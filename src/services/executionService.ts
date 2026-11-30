import type { Agent, ExecutionLog, ThinkingLevelOption, TraceStep } from '../types/agentcloud';
import { calculateExecutionCost } from '../utils/agentLogic';
import { authService } from './authService';
import { appConfig } from './config';

export interface RunAgentRequest {
  agent: Agent;
  input: string;
  inputFormat: 'text' | 'json';
  thinkingLevel: ThinkingLevelOption;
  maxTokens: number;
  timeoutMs: number;
  caller?: string;
  onTokenChunk: (chunk: string) => void;
}

export interface RunAgentResult {
  outputText: string;
  log: ExecutionLog;
  error?: string;
}

export async function executeAgentRun(req: RunAgentRequest): Promise<RunAgentResult> {
  const start = performance.now();
  const executionId = `ex_${Math.random().toString(16).slice(2, 10)}`;
  const caller = req.caller || 'console_live_runtime';
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), Math.max(100, req.timeoutMs));

  let statusCode = 500;
  try {
    const response = await fetch(`${appConfig.apiBaseUrl}/api/agents/run`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...authService.getAuthHeaders(),
      },
      signal: controller.signal,
      body: JSON.stringify({
        agentId: req.agent.id,
        model: req.agent.model,
        systemInstructions: req.agent.systemInstructions,
        prompt: req.input,
        thinkingLevel: req.thinkingLevel,
        maxTokens: req.maxTokens,
        timeoutMs: req.timeoutMs,
      }),
    });

    window.clearTimeout(timer);
    statusCode = response.status;
    const data = await response.json().catch(() => ({}));
    const latencyMs = Math.max(1, Math.round(performance.now() - start));
    const nowIso = new Date().toISOString();

    if (!response.ok) {
      const errMessage =
        (data as { error?: string }).error || `Runtime returned HTTP ${statusCode}`;
      const failedLog: ExecutionLog = {
        id: executionId,
        workspaceId: req.agent.workspaceId,
        agentId: req.agent.id,
        agentName: req.agent.name,
        statusCode,
        latencyMs,
        tokensIn: Math.ceil(req.input.length / 4),
        tokensOut: 0,
        costUsd: 0,
        timestamp: new Date().toTimeString().slice(0, 8),
        createdAtIso: nowIso,
        region: 'us-east-1',
        caller,
        requestPayload: {
          model: req.agent.model,
          input: req.input,
          thinking_level: req.thinkingLevel,
          timeout_ms: req.timeoutMs,
        },
        responsePayload: {
          status: statusCode,
          error: errMessage,
        },
        traceSteps: [
          {
            id: 'step_1',
            label: 'Gateway Dispatch',
            service: 'api-proxy',
            durationMs: Math.min(18, latencyMs),
            status: 'ok',
            detail: `Dispatched POST /api/agents/run for ${req.agent.id}`,
          },
          {
            id: 'step_2',
            label: `Upstream HTTP ${statusCode}`,
            service: 'gemini-runtime',
            durationMs: Math.max(1, latencyMs - 18),
            status: statusCode === 429 ? 'warn' : 'error',
            detail: errMessage,
          },
        ],
      };

      return {
        outputText: '',
        log: failedLog,
        error: errMessage,
      };
    }

    const fullText: string = (data as { text?: string }).text ?? '';
    req.onTokenChunk(fullText);

    const usage = (data as {
      usage?: { promptTokenCount?: number; candidatesTokenCount?: number } | null;
    }).usage;
    const tokensIn =
      usage?.promptTokenCount ?? Math.max(1, Math.ceil(req.input.length / 4));
    const tokensOut =
      usage?.candidatesTokenCount ?? Math.max(1, Math.ceil(fullText.length / 4));
    const cost = calculateExecutionCost(tokensIn, tokensOut, req.agent.executionPriceUsd);

    const traceSteps: TraceStep[] = [
      {
        id: 'step_1',
        label: 'Ingress Auth & Validation',
        service: 'edge-gateway',
        durationMs: Math.min(12, latencyMs),
        status: 'ok',
        detail: `Validated payload for ${req.agent.id}`,
      },
      {
        id: 'step_2',
        label: `${req.agent.memoryMode} Memory Policy`,
        service: 'memory-cloud',
        durationMs: Math.min(18, Math.max(1, latencyMs - 12)),
        status: 'ok',
        detail: `Bound ${req.agent.memoryMode} context`,
      },
      {
        id: 'step_3',
        label: 'Live Gemini Inference',
        service: 'gemini-server-proxy',
        durationMs: Math.max(1, latencyMs - 30),
        status: 'ok',
        detail: `Model ${req.agent.model} · Thinking ${req.thinkingLevel} · HTTP 200`,
        tokensUsed: tokensIn + tokensOut,
      },
    ];

    const log: ExecutionLog = {
      id: executionId,
      workspaceId: req.agent.workspaceId,
      agentId: req.agent.id,
      agentName: req.agent.name,
      statusCode: 200,
      latencyMs,
      tokensIn,
      tokensOut,
      costUsd: cost.totalCostUsd,
      timestamp: new Date().toTimeString().slice(0, 8),
      createdAtIso: nowIso,
      region: 'us-east-1',
      caller,
      requestPayload: {
        model: req.agent.model,
        input: req.input,
        format: req.inputFormat,
        thinking_level: req.thinkingLevel,
        max_tokens: req.maxTokens,
      },
      responsePayload: {
        output: fullText,
        cost_breakdown: cost,
      },
      traceSteps,
    };

    return { outputText: fullText, log };
  } catch (err: unknown) {
    window.clearTimeout(timer);
    const latencyMs = Math.max(1, Math.round(performance.now() - start));
    const isTimeout = err instanceof DOMException && err.name === 'AbortError';
    const errMessage = isTimeout
      ? `Client timeout exceeded (${req.timeoutMs}ms).`
      : err instanceof Error
      ? err.message
      : 'Network error calling /api/agents/run.';
    const code = isTimeout ? 408 : 500;

    const networkErrorLog: ExecutionLog = {
      id: executionId,
      workspaceId: req.agent.workspaceId,
      agentId: req.agent.id,
      agentName: req.agent.name,
      statusCode: code,
      latencyMs,
      tokensIn: Math.ceil(req.input.length / 4),
      tokensOut: 0,
      costUsd: 0,
      timestamp: new Date().toTimeString().slice(0, 8),
      createdAtIso: new Date().toISOString(),
      region: 'us-east-1',
      caller,
      requestPayload: { model: req.agent.model, input: req.input, timeout_ms: req.timeoutMs },
      responsePayload: { status: code, error: errMessage },
      traceSteps: [
        {
          id: 'step_1',
          label: isTimeout ? 'Request Timeout (408)' : 'Network Failure',
          service: 'client-transport',
          durationMs: latencyMs,
          status: 'error',
          detail: errMessage,
        },
      ],
    };

    return {
      outputText: '',
      log: networkErrorLog,
      error: errMessage,
    };
  }
}
