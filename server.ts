import crypto from 'crypto';
import dotenv from 'dotenv';
import express from 'express';
import fs from 'fs';
import http from 'http';
import net from 'net';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import {
  hashApiKey,
  hashPassword,
  requireAuth,
  signSessionToken,
  verifyPassword,
  verifySessionToken,
  type AuthenticatedRequest,
} from './server/auth';
import { getOrCreateUserSettings, readDb, writeDb } from './server/store';
import {
  calculateExecutionCost,
  CREDIT_PACK_CATALOG,
  generateApiKeyToken,
  PLAN_CATALOG,
} from './src/utils/agentLogic';
import type { BillingTransaction, CreditPackId, ExecutionLog } from './src/types/agentcloud';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT || 3000);

process.on('unhandledRejection', (reason) => {
  console.error('Unhandled Promise Rejection in Klyra server:', reason);
});

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function resolveThinkingLevel(raw: unknown): ThinkingLevel {
  switch (String(raw || 'LOW').toUpperCase()) {
    case 'MINIMAL':
      return ThinkingLevel.MINIMAL;
    case 'MEDIUM':
      return ThinkingLevel.MEDIUM;
    case 'HIGH':
      return ThinkingLevel.HIGH;
    case 'LOW':
    default:
      return ThinkingLevel.LOW;
  }
}

function isSafeWebhookUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '::1' ||
      host === '169.254.169.254' ||
      host.endsWith('.local') ||
      host.endsWith('.internal')
    ) {
      return false;
    }
    if (net.isIPv4(host)) {
      const parts = host.split('.').map(Number);
      if (
        parts[0] === 10 ||
        parts[0] === 127 ||
        (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) ||
        (parts[0] === 192 && parts[1] === 168) ||
        (parts[0] === 169 && parts[1] === 254)
      ) {
        return false;
      }
    }
    return true;
  } catch {
    return false;
  }
}

async function runGeminiInference(params: {
  model: string;
  systemInstructions?: string;
  prompt: string;
  thinkingLevel?: unknown;
  maxTokens?: unknown;
  timeoutMs?: unknown;
}) {
  const ai = getGeminiClient();
  if (!ai) {
    const err = new Error(
      'GEMINI_API_KEY is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets to execute live Gemini inference.'
    ) as Error & { statusCode?: number };
    err.statusCode = 503;
    throw err;
  }

  const selectedModel = params.model.trim() || 'gemini-4-hydrogen';
  const parsedTimeout =
    typeof params.timeoutMs === 'number' && params.timeoutMs > 0
      ? Math.min(params.timeoutMs, 60000)
      : 25000;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), parsedTimeout);

  const generationConfig: {
    systemInstruction?: string;
    maxOutputTokens?: number;
    thinkingConfig?: { thinkingLevel: ThinkingLevel };
    abortSignal?: AbortSignal;
  } = {
    abortSignal: controller.signal,
  };

  if (params.systemInstructions && params.systemInstructions.trim()) {
    generationConfig.systemInstruction = params.systemInstructions.trim();
  }
  if (typeof params.maxTokens === 'number' && params.maxTokens >= 1 && params.maxTokens <= 8192) {
    generationConfig.maxOutputTokens = Math.round(params.maxTokens);
  }
  if (selectedModel.startsWith('gemini-4') || selectedModel.startsWith('gemini-3')) {
    generationConfig.thinkingConfig = {
      thinkingLevel: resolveThinkingLevel(params.thinkingLevel),
    };
  }

  try {
    const response = await ai.models.generateContent({
      model: selectedModel,
      contents: params.prompt,
      config: generationConfig,
    });
    clearTimeout(timer);
    return {
      text: response.text ?? '',
      usage: response.usageMetadata ?? null,
      model: selectedModel,
    };
  } catch (err: unknown) {
    clearTimeout(timer);
    if (controller.signal.aborted) {
      const timeoutErr = new Error(`Execution timed out after ${parsedTimeout}ms.`) as Error & {
        statusCode?: number;
      };
      timeoutErr.statusCode = 408;
      throw timeoutErr;
    }
    const message = err instanceof Error ? err.message : 'Upstream Gemini execution failed.';
    const upstreamErr = new Error(message) as Error & { statusCode?: number };
    upstreamErr.statusCode =
      message.includes('429') || message.includes('RESOURCE_EXHAUSTED')
        ? 429
        : message.includes('401') || message.includes('API_KEY_INVALID')
        ? 401
        : 502;
    throw upstreamErr;
  }
}

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);

  app.use(
    express.json({
      limit: '1mb',
      verify: (req, _res, buf) => {
        (req as express.Request & { rawBody?: Buffer }).rawBody = buf;
      },
    })
  );

  // Health & Infrastructure Telemetry
  app.get('/api/health', (_req, res) => {
    const hasGeminiKey = Boolean(
      process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'
    );
    const db = readDb();
    res.json({
      status: 'operational',
      runtime: 'klyra-runtime-v2.4.1',
      geminiConfigured: hasGeminiKey,
      registeredUsers: db.users.length,
      persistedAgents: db.data.agents.length,
      persistedExecutions: db.data.logs.length,
      timestamp: new Date().toISOString(),
    });
  });

  // --- Authentication Routes ---
  app.post('/api/auth/signup', async (req, res, next) => {
    try {
      const { name, email, password } = req.body ?? {};
      if (typeof name !== 'string' || name.trim().length < 2) {
        res.status(400).json({ error: 'Name must be at least 2 characters.' });
        return;
      }
      if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
        res.status(400).json({ error: 'Enter a valid email address.' });
        return;
      }
      if (typeof password !== 'string' || password.length < 8) {
        res.status(400).json({ error: 'Password must be at least 8 characters.' });
        return;
      }

      const normalizedEmail = email.trim().toLowerCase();
      const db = readDb();
      if (db.users.some((u) => u.email === normalizedEmail)) {
        res.status(409).json({ error: 'An account with this email already exists.' });
        return;
      }

      const userId = `usr_${crypto.randomBytes(8).toString('hex')}`;
      const passwordHash = await hashPassword(password);
      const user = {
        id: userId,
        name: name.trim(),
        email: normalizedEmail,
        passwordHash,
        role: 'Workspace Owner',
        createdAt: new Date().toISOString(),
      };

      db.users.push(user);
      writeDb(db);
      getOrCreateUserSettings(db, userId);

      const token = signSessionToken({
        sub: user.id,
        email: user.email,
        name: user.name,
      });

      res.status(201).json({
        token,
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
        },
      });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/auth/login', async (req, res, next) => {
    try {
      const { email, password } = req.body ?? {};
      if (typeof email !== 'string' || typeof password !== 'string') {
        res.status(400).json({ error: 'Email and password are required.' });
        return;
      }

      const normalizedEmail = email.trim().toLowerCase();
      const db = readDb();
      const user = db.users.find((u) => u.email === normalizedEmail);
      if (!user) {
        res.status(401).json({ error: 'Invalid email or password.' });
        return;
      }

      const valid = await verifyPassword(password, user.passwordHash);
      if (!valid) {
        res.status(401).json({ error: 'Invalid email or password.' });
        return;
      }

      const token = signSessionToken({
        sub: user.id,
        email: user.email,
        name: user.name,
      });

      res.json({
        token,
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
        },
      });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/auth/reset', (req, res) => {
    const { email } = req.body ?? {};
    if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      res.status(400).json({ error: 'Enter a valid email address.' });
      return;
    }
    res.json({
      sent: true,
      message: `If an account exists for ${email.trim().toLowerCase()}, recovery instructions have been queued.`,
    });
  });

  app.get('/api/auth/session', requireAuth, (req: AuthenticatedRequest, res) => {
    res.json({ user: req.user });
  });

  // --- Protected Production Workspace State ---
  app.get('/api/workspace', requireAuth, (req: AuthenticatedRequest, res) => {
    const userId = req.user!.sub;
    const db = readDb();
    const settings = getOrCreateUserSettings(db, userId);

    res.json({
      agents: db.data.agents.filter((a) => a.ownerId === userId),
      logs: db.data.logs.filter((l) => l.ownerId === userId),
      memoryRecords: db.data.memoryRecords.filter((m) => m.ownerId === userId),
      pipelineNodes: db.data.pipelineNodes.filter((n) => n.ownerId === userId),
      pipelineEdges: db.data.pipelineEdges.filter((e) => e.ownerId === userId),
      apiKeys: db.data.apiKeys
        .filter((k) => k.ownerId === userId)
        .map(({ keyHash: _ignored, ...safeKey }) => safeKey),
      webhooks: db.data.webhooks.filter((w) => w.ownerId === userId),
      billingTransactions: db.data.billingTransactions.filter((t) => t.ownerId === userId),
      settings,
    });
  });

  // --- Agents CRUD ---
  app.post('/api/agents', requireAuth, (req: AuthenticatedRequest, res) => {
    const userId = req.user!.sub;
    const body = req.body ?? {};
    if (
      typeof body.id !== 'string' ||
      !/^(klyra|ac)_[a-z0-9_]{3,48}$/.test(body.id) ||
      typeof body.name !== 'string' ||
      body.name.trim().length < 3
    ) {
      res.status(400).json({ error: 'Invalid agent ID or name.' });
      return;
    }

    const db = readDb();
    if (db.data.agents.some((a) => a.ownerId === userId && a.id === body.id)) {
      res.status(409).json({ error: `Agent ID "${body.id}" already exists in this workspace.` });
      return;
    }

    const created = {
      id: body.id,
      workspaceId: 'klyra-production' as const,
      name: body.name.trim(),
      description: String(body.description || '').trim(),
      visibility: (['Public', 'Private', 'Team'].includes(body.visibility)
        ? body.visibility
        : 'Private') as 'Public' | 'Private' | 'Team',
      status: 'Active' as const,
      trustScore: 95,
      runtimeVersion: 'v2.4.1',
      model: String(body.model || 'gemini-4-hydrogen'),
      systemInstructions: String(body.systemInstructions || '').trim(),
      tools: Array.isArray(body.tools) ? body.tools.map(String) : [],
      memoryMode: (['Stateless', 'Persistent', 'Shared', 'Team'].includes(body.memoryMode)
        ? body.memoryMode
        : 'Stateless') as 'Stateless' | 'Persistent' | 'Shared' | 'Team',
      executionPriceUsd: Number(body.executionPriceUsd) || 0,
      avgLatencyMs: 0,
      executions24h: 0,
      successRate: 100,
      author: req.user!.name,
      updatedAt: new Date().toISOString(),
      ownerId: userId,
    };

    db.data.agents.unshift(created);
    writeDb(db);
    res.status(201).json(created);
  });

  // --- Execution Logs ---
  app.post('/api/logs', requireAuth, (req: AuthenticatedRequest, res) => {
    const userId = req.user!.sub;
    const log = req.body;
    if (!log || typeof log.id !== 'string' || typeof log.agentId !== 'string') {
      res.status(400).json({ error: 'Invalid execution log payload.' });
      return;
    }

    const db = readDb();
    const storedLog = {
      ...log,
      createdAtIso: log.createdAtIso || new Date().toISOString(),
      workspaceId: 'klyra-production' as const,
      ownerId: userId,
    };
    db.data.logs.unshift(storedLog);

    const agent = db.data.agents.find((a) => a.ownerId === userId && a.id === log.agentId);
    if (agent) {
      const prevCount = agent.executions24h;
      agent.executions24h = prevCount + 1;
      agent.avgLatencyMs =
        prevCount === 0
          ? Number(log.latencyMs) || 0
          : Math.round((agent.avgLatencyMs * prevCount + Number(log.latencyMs || 0)) / (prevCount + 1));
      const userAgentLogs = db.data.logs.filter(
        (l) => l.ownerId === userId && l.agentId === agent.id
      );
      const okCount = userAgentLogs.filter((l) => l.statusCode >= 200 && l.statusCode < 300).length;
      agent.successRate =
        userAgentLogs.length > 0
          ? Number(((okCount / userAgentLogs.length) * 100).toFixed(1))
          : 100;
      agent.updatedAt = new Date().toISOString();
    }

    const settings = getOrCreateUserSettings(db, userId);
    const tokenCredits = Math.max(
      1,
      Math.ceil(((Number(log.tokensIn) || 0) + (Number(log.tokensOut) || 0)) / 100)
    );
    settings.computeCreditsUsed = Math.min(
      settings.computeCreditsLimit,
      settings.computeCreditsUsed + tokenCredits
    );

    writeDb(db);
    res.status(201).json({ log: storedLog, settings });
  });

  // --- Memory Namespaces ---
  app.post('/api/memory', requireAuth, (req: AuthenticatedRequest, res) => {
    const userId = req.user!.sub;
    const body = req.body ?? {};
    if (
      typeof body.namespace !== 'string' ||
      !body.namespace.trim() ||
      typeof body.key !== 'string' ||
      !body.key.trim()
    ) {
      res.status(400).json({ error: 'Namespace and key are required.' });
      return;
    }

    const db = readDb();
    const record = {
      id: `mem_${crypto.randomBytes(6).toString('hex')}`,
      workspaceId: 'klyra-production' as const,
      namespace: body.namespace.trim().toLowerCase().replace(/[^a-z0-9_]+/g, '_'),
      mode: (['Persistent', 'Shared', 'Team'].includes(body.mode) ? body.mode : 'Persistent') as
        | 'Persistent'
        | 'Shared'
        | 'Team',
      agentId: String(body.agentId || 'unassigned'),
      key: body.key.trim(),
      summary: String(body.summary || 'Persisted vector context').trim(),
      vectorCount: Number(body.vectorCount) || 0,
      sizeKb: Number(body.sizeKb) || 12,
      ttl: body.mode === 'Shared' ? '24 hours' : '30 days',
      updatedAt: new Date().toISOString(),
      ownerId: userId,
    };

    db.data.memoryRecords.unshift(record);
    writeDb(db);
    res.status(201).json(record);
  });

  app.delete('/api/memory/:id', requireAuth, (req: AuthenticatedRequest, res) => {
    const userId = req.user!.sub;
    const db = readDb();
    const before = db.data.memoryRecords.length;
    db.data.memoryRecords = db.data.memoryRecords.filter(
      (m) => !(m.ownerId === userId && m.id === req.params.id)
    );
    if (db.data.memoryRecords.length === before) {
      res.status(404).json({ error: 'Memory namespace not found.' });
      return;
    }
    writeDb(db);
    res.json({ deleted: true });
  });

  // --- Network Pipeline Nodes & Edges ---
  app.post('/api/network/nodes', requireAuth, (req: AuthenticatedRequest, res) => {
    const userId = req.user!.sub;
    const { node, edge } = req.body ?? {};
    if (!node || typeof node.id !== 'string' || typeof node.agentId !== 'string') {
      res.status(400).json({ error: 'Invalid pipeline node.' });
      return;
    }

    const db = readDb();
    const storedNode = { ...node, ownerId: userId };
    db.data.pipelineNodes.push(storedNode);
    let storedEdge = null;
    if (edge && typeof edge.id === 'string') {
      storedEdge = { ...edge, ownerId: userId };
      db.data.pipelineEdges.push(storedEdge);
    }
    writeDb(db);
    res.status(201).json({ node: storedNode, edge: storedEdge });
  });

  // --- API Keys (Server-Generated & Hashed) ---
  app.post('/api/keys', requireAuth, (req: AuthenticatedRequest, res) => {
    const userId = req.user!.sub;
    const { name, scope } = req.body ?? {};
    const label = typeof name === 'string' && name.trim() ? name.trim() : 'Workspace API Key';
    const validScope = ['full-access', 'runtime-only', 'read-only'].includes(scope)
      ? scope
      : 'runtime-only';

    const generated = generateApiKeyToken(crypto.randomBytes(12).toString('hex'));
    const record = {
      id: generated.id,
      workspaceId: 'klyra-production' as const,
      name: label,
      maskedKey: generated.maskedKey,
      prefix: generated.prefix,
      scope: validScope,
      lastUsed: 'Never',
      createdAt: new Date().toISOString().slice(0, 10),
      status: 'Active' as const,
      keyHash: hashApiKey(generated.fullKey),
      ownerId: userId,
    };

    const db = readDb();
    db.data.apiKeys.unshift(record);
    writeDb(db);

    const { keyHash: _ignored, ...safeRecord } = record;
    res.status(201).json({
      record: safeRecord,
      plaintextKey: generated.fullKey, // Returned once at creation
    });
  });

  app.post('/api/keys/:id/revoke', requireAuth, (req: AuthenticatedRequest, res) => {
    const userId = req.user!.sub;
    const db = readDb();
    const target = db.data.apiKeys.find((k) => k.ownerId === userId && k.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'API key not found.' });
      return;
    }
    target.status = 'Revoked';
    writeDb(db);
    const { keyHash: _ignored, ...safeRecord } = target;
    res.json(safeRecord);
  });

  // --- Webhooks & Workspace Settings ---
  app.post('/api/webhooks', requireAuth, (req: AuthenticatedRequest, res) => {
    const userId = req.user!.sub;
    const { url, events } = req.body ?? {};
    if (typeof url !== 'string' || !isSafeWebhookUrl(url.trim())) {
      res.status(400).json({
        error: 'Provide a valid public http(s) webhook URL (private/loopback hosts are blocked).',
      });
      return;
    }

    const db = readDb();
    const wh = {
      id: `wh_${crypto.randomBytes(6).toString('hex')}`,
      workspaceId: 'klyra-production' as const,
      url: url.trim(),
      events: Array.isArray(events) && events.length ? events.map(String) : ['execution.completed'],
      active: true,
      secretHint: `whsec_••••${crypto.randomBytes(2).toString('hex')}`,
      deliveryRate: 100.0,
      ownerId: userId,
    };
    db.data.webhooks.unshift(wh);
    writeDb(db);
    res.status(201).json(wh);
  });

  app.patch('/api/webhooks/:id/toggle', requireAuth, (req: AuthenticatedRequest, res) => {
    const userId = req.user!.sub;
    const db = readDb();
    const wh = db.data.webhooks.find((w) => w.ownerId === userId && w.id === req.params.id);
    if (!wh) {
      res.status(404).json({ error: 'Webhook not found.' });
      return;
    }
    wh.active = !wh.active;
    writeDb(db);
    res.json(wh);
  });

  app.patch('/api/workspace/settings', requireAuth, (req: AuthenticatedRequest, res) => {
    const userId = req.user!.sub;
    const { region, concurrencyLimit, selectedPlan } = req.body ?? {};
    const db = readDb();
    const settings = getOrCreateUserSettings(db, userId);

    if (typeof region === 'string' && ['us-east-1', 'eu-west-1', 'us-west-2'].includes(region)) {
      settings.region = region;
    }
    if (typeof concurrencyLimit === 'number' && concurrencyLimit > 0 && concurrencyLimit <= 10000) {
      settings.concurrencyLimit = concurrencyLimit;
    }
    if (selectedPlan === 'developer') {
      settings.selectedPlan = 'developer';
      settings.computeCreditsLimit = Math.max(settings.computeCreditsLimit, 10000);
    }

    writeDb(db);
    res.json(settings);
  });

  // --- Razorpay Billing & Checkout Verification ---
  function resolveAuthoritativeBillingItem(body: {
    type?: unknown;
    planTarget?: unknown;
    creditPackId?: unknown;
  }): {
    type: 'plan_upgrade' | 'credit_topup';
    description: string;
    amountInr: number;
    amountUsd: number;
    creditsAdded: number;
    planTarget?: 'pro' | 'enterprise';
  } | null {
    if (body.type === 'plan_upgrade') {
      const target =
        body.planTarget === 'enterprise'
          ? 'enterprise'
          : body.planTarget === 'pro'
          ? 'pro'
          : null;
      if (!target) return null;
      const plan = PLAN_CATALOG[target];
      return {
        type: 'plan_upgrade',
        description: `Klyra ${plan.label} Plan Upgrade`,
        amountInr: plan.priceInr,
        amountUsd: plan.priceUsd,
        creditsAdded: plan.creditsLimit,
        planTarget: target,
      };
    }
    if (body.type === 'credit_topup') {
      const packId =
        typeof body.creditPackId === 'string' && body.creditPackId in CREDIT_PACK_CATALOG
          ? (body.creditPackId as CreditPackId)
          : null;
      if (!packId) return null;
      const pack = CREDIT_PACK_CATALOG[packId];
      return {
        type: 'credit_topup',
        description: `Compute Top-Up (${pack.label})`,
        amountInr: pack.amountInr,
        amountUsd: pack.amountUsd,
        creditsAdded: pack.credits,
      };
    }
    return null;
  }

  app.get('/api/billing/status', (_req, res) => {
    const keyId = process.env.RAZORPAY_KEY_ID?.trim();
    const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();
    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET?.trim();
    res.json({
      razorpayConfigured: Boolean(keyId && keySecret),
      webhookConfigured: Boolean(webhookSecret),
    });
  });

  app.post('/api/billing/razorpay/order', requireAuth, async (req: AuthenticatedRequest, res) => {
    const userId = req.user!.sub;
    const item = resolveAuthoritativeBillingItem(req.body ?? {});
    if (!item) {
      res.status(400).json({ error: 'Invalid billing plan or credit pack selection.' });
      return;
    }

    const rzpKeyId = process.env.RAZORPAY_KEY_ID?.trim();
    const rzpKeySecret = process.env.RAZORPAY_KEY_SECRET?.trim();
    if (!rzpKeyId || !rzpKeySecret) {
      res.status(503).json({
        error:
          'Server Razorpay credentials (RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET) are not configured. Set them in server environment secrets.',
      });
      return;
    }

    const amountPaise = Math.round(item.amountInr * 100);
    const receipt = `rcpt_${crypto.randomBytes(6).toString('hex')}`;

    try {
      const basicAuth = Buffer.from(`${rzpKeyId}:${rzpKeySecret}`).toString('base64');
      const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        headers: {
          Authorization: `Basic ${basicAuth}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount: amountPaise,
          currency: 'INR',
          receipt,
          notes: {
            workspace_user_id: userId,
            billing_type: item.type,
            description: item.description,
          },
        }),
      });

      const rzpData = (await rzpRes.json().catch(() => ({}))) as {
        id?: string;
        error?: { description?: string };
      };
      if (!rzpRes.ok || !rzpData.id) {
        res.status(502).json({
          error: rzpData.error?.description || `Razorpay order creation failed (${rzpRes.status}).`,
        });
        return;
      }

      const tx: BillingTransaction & { ownerId: string } = {
        id: `tx_${crypto.randomBytes(6).toString('hex')}`,
        workspaceId: 'klyra-production',
        type: item.type,
        description: item.description,
        amountInr: item.amountInr,
        amountUsd: item.amountUsd,
        creditsAdded: item.creditsAdded,
        planTarget: item.planTarget,
        razorpayOrderId: rzpData.id,
        status: 'created',
        mode: 'razorpay_live',
        createdAt: new Date().toISOString(),
        ownerId: userId,
      };

      const db = readDb();
      db.data.billingTransactions.unshift(tx);
      writeDb(db);

      const { ownerId: _ignored, ...publicTx } = tx;
      res.status(201).json({
        orderId: rzpData.id,
        amountPaise,
        currency: 'INR',
        keyId: rzpKeyId,
        description: item.description,
        transaction: publicTx,
      });
    } catch (err: unknown) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Unable to reach Razorpay Orders API.',
      });
    }
  });

  app.post('/api/billing/razorpay/verify', requireAuth, (req: AuthenticatedRequest, res) => {
    const userId = req.user!.sub;
    const { transactionId, razorpayOrderId, razorpayPaymentId, razorpaySignature } =
      req.body ?? {};

    if (
      typeof transactionId !== 'string' ||
      typeof razorpayOrderId !== 'string' ||
      typeof razorpayPaymentId !== 'string' ||
      typeof razorpaySignature !== 'string'
    ) {
      res.status(400).json({ error: 'Missing required Razorpay verification fields.' });
      return;
    }

    const rzpKeySecret = process.env.RAZORPAY_KEY_SECRET?.trim();
    if (!rzpKeySecret) {
      res.status(503).json({
        error: 'Server RAZORPAY_KEY_SECRET is not configured for signature verification.',
      });
      return;
    }

    const db = readDb();
    const tx = db.data.billingTransactions.find(
      (t) => t.ownerId === userId && t.id === transactionId && t.razorpayOrderId === razorpayOrderId
    );
    if (!tx) {
      res.status(404).json({ error: 'Matching billing order was not found for this workspace.' });
      return;
    }

    const expectedSig = crypto
      .createHmac('sha256', rzpKeySecret)
      .update(`${razorpayOrderId}|${razorpayPaymentId}`)
      .digest('hex');

    const providedBuf = Buffer.from(razorpaySignature, 'utf8');
    const expectedBuf = Buffer.from(expectedSig, 'utf8');
    if (
      providedBuf.length !== expectedBuf.length ||
      !crypto.timingSafeEqual(providedBuf, expectedBuf)
    ) {
      tx.status = 'failed';
      writeDb(db);
      res.status(400).json({ error: 'Invalid Razorpay payment signature.' });
      return;
    }

    const settings = getOrCreateUserSettings(db, userId);
    if (tx.status !== 'verified') {
      tx.status = 'verified';
      tx.razorpayPaymentId = razorpayPaymentId;
      tx.verifiedAt = new Date().toISOString();

      if (tx.type === 'plan_upgrade' && tx.planTarget) {
        settings.selectedPlan = tx.planTarget;
        settings.computeCreditsLimit = Math.max(
          settings.computeCreditsLimit,
          PLAN_CATALOG[tx.planTarget].creditsLimit
        );
      } else {
        settings.computeCreditsLimit += tx.creditsAdded;
      }
      writeDb(db);
    }

    const { ownerId: _ignored, ...publicTx } = tx;
    res.json({ transaction: publicTx, settings });
  });

  app.post('/api/billing/razorpay/webhook', (req, res) => {
    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET?.trim();
    if (!webhookSecret) {
      res.status(503).json({ error: 'RAZORPAY_WEBHOOK_SECRET is not configured on the server.' });
      return;
    }

    const sig = req.headers['x-razorpay-signature'];
    if (typeof sig !== 'string' || !sig) {
      res.status(400).json({ error: 'Missing X-Razorpay-Signature header.' });
      return;
    }

    const rawBody =
      (req as express.Request & { rawBody?: Buffer }).rawBody ??
      Buffer.from(JSON.stringify(req.body ?? {}), 'utf8');
    const expectedSig = crypto
      .createHmac('sha256', webhookSecret)
      .update(rawBody)
      .digest('hex');

    const sigBuf = Buffer.from(sig, 'utf8');
    const expBuf = Buffer.from(expectedSig, 'utf8');
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      res.status(401).json({ error: 'Webhook signature verification failed.' });
      return;
    }

    const event = (req.body as { event?: string })?.event;
    if (event === 'payment.captured') {
      const entity = (
        req.body as {
          payload?: { payment?: { entity?: { id?: string; order_id?: string } } };
        }
      )?.payload?.payment?.entity;
      if (entity?.order_id && entity?.id) {
        const db = readDb();
        const tx = db.data.billingTransactions.find(
          (t) => t.razorpayOrderId === entity.order_id && t.mode === 'razorpay_live'
        );
        if (tx && tx.status !== 'verified') {
          tx.status = 'verified';
          tx.razorpayPaymentId = entity.id;
          tx.verifiedAt = new Date().toISOString();
          const settings = getOrCreateUserSettings(db, tx.ownerId);
          if (tx.type === 'plan_upgrade' && tx.planTarget) {
            settings.selectedPlan = tx.planTarget;
            settings.computeCreditsLimit = Math.max(
              settings.computeCreditsLimit,
              PLAN_CATALOG[tx.planTarget].creditsLimit
            );
          } else {
            settings.computeCreditsLimit += tx.creditsAdded;
          }
          writeDb(db);
        }
      }
    }

    res.json({ received: true });
  });

  // --- Authenticated Live Gemini Agent Execution Route (Console Playground & DAG) ---
  app.post('/api/agents/run', requireAuth, async (req: AuthenticatedRequest, res) => {
    const { model, systemInstructions, prompt, thinkingLevel, maxTokens, timeoutMs } =
      req.body ?? {};
    if (!prompt || typeof prompt !== 'string' || !prompt.trim()) {
      res.status(400).json({ error: 'Request body must include a non-empty prompt string.' });
      return;
    }

    try {
      const result = await runGeminiInference({
        model: typeof model === 'string' && model.trim() ? model : 'gemini-4-hydrogen',
        systemInstructions: typeof systemInstructions === 'string' ? systemInstructions : undefined,
        prompt,
        thinkingLevel,
        maxTokens,
        timeoutMs,
      });
      res.json(result);
    } catch (err: unknown) {
      const status = (err as { statusCode?: number }).statusCode || 502;
      const message = err instanceof Error ? err.message : 'Upstream Gemini execution failed.';
      res.status(status).json({ error: message });
    }
  });

  // --- Public-Facing Programmatic Endpoint (Session Bearer OR Workspace klyra_live_ Key) ---
  app.post('/api/v1/agents/:agentId/run', async (req, res) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Provide Authorization: Bearer <token_or_klyra_live_key>.' });
      return;
    }
    const bearer = authHeader.slice(7).trim();
    const db = readDb();

    let ownerId: string | null = null;
    let callerLabel = 'session_api';

    if (bearer.startsWith('klyra_live_')) {
      const hashed = hashApiKey(bearer);
      const matchedKey = db.data.apiKeys.find(
        (k) => k.keyHash === hashed && k.status === 'Active' && k.scope !== 'read-only'
      );
      if (!matchedKey) {
        res.status(401).json({ error: 'Invalid, revoked, or read-only API key.' });
        return;
      }
      ownerId = matchedKey.ownerId;
      callerLabel = matchedKey.prefix;
      matchedKey.lastUsed = new Date().toISOString();
    } else {
      const sessionPayload = verifySessionToken(bearer);
      if (!sessionPayload) {
        res.status(401).json({ error: 'Invalid or expired Bearer token.' });
        return;
      }
      ownerId = sessionPayload.sub;
    }

    const agent = db.data.agents.find(
      (a) => a.ownerId === ownerId && a.id === req.params.agentId
    );
    if (!agent) {
      res.status(404).json({ error: `Agent "${req.params.agentId}" not found in workspace.` });
      return;
    }

    const { input, thinkingLevel, maxTokens, timeoutMs } = req.body ?? {};
    const promptText =
      typeof input === 'string'
        ? input
        : input !== undefined
        ? JSON.stringify(input)
        : '';
    if (!promptText.trim()) {
      res.status(400).json({ error: 'Request body must include non-empty "input".' });
      return;
    }

    const startedAt = Date.now();
    const execId = `ex_${crypto.randomBytes(4).toString('hex')}`;
    try {
      const result = await runGeminiInference({
        model: agent.model,
        systemInstructions: agent.systemInstructions,
        prompt: promptText,
        thinkingLevel,
        maxTokens,
        timeoutMs,
      });

      const latencyMs = Math.max(1, Date.now() - startedAt);
      const tokensIn =
        result.usage?.promptTokenCount ?? Math.max(1, Math.ceil(promptText.length / 4));
      const tokensOut =
        result.usage?.candidatesTokenCount ?? Math.max(1, Math.ceil(result.text.length / 4));
      const cost = calculateExecutionCost(tokensIn, tokensOut, agent.executionPriceUsd);

      const newLog: ExecutionLog & { ownerId: string } = {
        id: execId,
        workspaceId: 'klyra-production',
        agentId: agent.id,
        agentName: agent.name,
        statusCode: 200,
        latencyMs,
        tokensIn,
        tokensOut,
        costUsd: cost.totalCostUsd,
        timestamp: new Date().toTimeString().slice(0, 8),
        createdAtIso: new Date().toISOString(),
        region: getOrCreateUserSettings(db, ownerId).region,
        caller: callerLabel,
        requestPayload: { input: promptText, model: agent.model },
        responsePayload: { output: result.text, cost_breakdown: cost },
        traceSteps: [
          {
            id: 'step_1',
            label: 'API Gateway Invocation',
            service: 'api-v1',
            durationMs: latencyMs,
            status: 'ok',
            detail: `Model ${result.model} · HTTP 200`,
            tokensUsed: tokensIn + tokensOut,
          },
        ],
        ownerId,
      };

      db.data.logs.unshift(newLog);
      const prevCount = agent.executions24h;
      agent.executions24h = prevCount + 1;
      agent.avgLatencyMs =
        prevCount === 0
          ? latencyMs
          : Math.round((agent.avgLatencyMs * prevCount + latencyMs) / (prevCount + 1));
      agent.updatedAt = new Date().toISOString();
      writeDb(db);

      res.json({
        executionId: execId,
        agentId: agent.id,
        model: result.model,
        latencyMs,
        output: result.text,
        usage: result.usage,
        costUsd: cost.totalCostUsd,
      });
    } catch (err: unknown) {
      const status = (err as { statusCode?: number }).statusCode || 502;
      const message = err instanceof Error ? err.message : 'Agent invocation failed.';
      res.status(status).json({ error: message });
    }
  });

  // Express API error middleware
  app.use('/api', (err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error('API route error:', err);
    const status = (err as { statusCode?: number }).statusCode || 500;
    const message = err instanceof Error ? err.message : 'Internal server error.';
    if (!res.headersSent) {
      res.status(status).json({ error: message });
    }
  });

  if (process.env.NODE_ENV === 'production') {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR === 'true' ? false : { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Klyra server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Klyra server:', err);
  process.exit(1);
});
