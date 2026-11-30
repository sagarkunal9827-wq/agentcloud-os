import type {
  Agent,
  AgentStatus,
  AgentVisibility,
  DeployDraft,
  ExecutionLog,
  HttpStatusCode,
  TimeframeKey,
} from '../types/agentcloud';

export function slugifyAgentId(name: string, suffix = '01'): string {
  const cleaned = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 22);
  if (!cleaned) {
    return `klyra_agent_${suffix}`;
  }
  const normalized =
    cleaned.startsWith('klyra_') || cleaned.startsWith('ac_') ? cleaned : `klyra_${cleaned}`;
  return /_\d+$/.test(normalized) ? normalized : `${normalized}_${suffix}`;
}

export function calculateExecutionCost(
  tokensIn: number,
  tokensOut: number,
  agentPriceUsd: number
): {
  computeCostUsd: number;
  platformFeeUsd: number;
  totalCostUsd: number;
} {
  const safeIn = Math.max(0, tokensIn);
  const safeOut = Math.max(0, tokensOut);
  const safePrice = Math.max(0, agentPriceUsd);
  // Compute baseline: $0.15 / 1M input tokens, $0.60 / 1M output tokens
  const computeCostUsd = Number(
    ((safeIn * 0.00000015) + (safeOut * 0.0000006)).toFixed(6)
  );
  const platformFeeUsd = Number((safePrice * 0.08).toFixed(6));
  const totalCostUsd = Number((computeCostUsd + safePrice + platformFeeUsd).toFixed(6));
  return { computeCostUsd, platformFeeUsd, totalCostUsd };
}

export interface AgentFilterOptions {
  search: string;
  visibility: 'All' | AgentVisibility;
  status: 'All' | AgentStatus;
}

export function filterAgents(agents: Agent[], filters: AgentFilterOptions): Agent[] {
  const q = filters.search.trim().toLowerCase();
  return agents.filter((agent) => {
    if (filters.visibility !== 'All' && agent.visibility !== filters.visibility) {
      return false;
    }
    if (filters.status !== 'All' && agent.status !== filters.status) {
      return false;
    }
    if (!q) return true;
    return (
      agent.id.toLowerCase().includes(q) ||
      agent.name.toLowerCase().includes(q) ||
      agent.description.toLowerCase().includes(q) ||
      agent.model.toLowerCase().includes(q)
    );
  });
}

export interface LogFilterOptions {
  status: 'All' | HttpStatusCode;
  agentId: 'All' | string;
  search: string;
}

export function filterLogs(logs: ExecutionLog[], filters: LogFilterOptions): ExecutionLog[] {
  const q = filters.search.trim().toLowerCase();
  return logs.filter((log) => {
    if (filters.status !== 'All' && log.statusCode !== filters.status) {
      return false;
    }
    if (filters.agentId !== 'All' && log.agentId !== filters.agentId) {
      return false;
    }
    if (!q) return true;
    return (
      log.id.toLowerCase().includes(q) ||
      log.agentId.toLowerCase().includes(q) ||
      log.agentName.toLowerCase().includes(q) ||
      log.region.toLowerCase().includes(q)
    );
  });
}

export function computeDashboardKpis(agents: Agent[], logs: ExecutionLog[]) {
  const activeAgents = agents.filter((a) => a.status === 'Active').length;
  const totalExecutions24h =
    logs.length > 0
      ? logs.length
      : agents.reduce((acc, a) => acc + a.executions24h, 0);
  const avgLatencyMs =
    logs.length > 0
      ? Math.round(logs.reduce((acc, l) => acc + l.latencyMs, 0) / logs.length)
      : agents.length > 0
      ? Math.round(agents.reduce((acc, a) => acc + a.avgLatencyMs, 0) / agents.length)
      : 0;
  const computeSpendUsd = Number(
    logs.reduce((acc, l) => acc + l.costUsd, 0).toFixed(4)
  );

  return {
    activeAgents,
    totalAgents: agents.length,
    totalExecutions24h,
    avgLatencyMs,
    computeSpendUsd,
  };
}

function parseLogTimeMs(log: ExecutionLog, fallbackRefMs: number): number | null {
  if (log.createdAtIso) {
    const parsed = Date.parse(log.createdAtIso);
    if (!Number.isNaN(parsed)) return parsed;
  }
  const match = /^(\d{2}):(\d{2}):(\d{2})$/.exec(log.timestamp.trim());
  if (match) {
    const d = new Date(fallbackRefMs);
    d.setHours(Number(match[1]), Number(match[2]), Number(match[3]), 0);
    return d.getTime();
  }
  return null;
}

export interface TrafficBucket {
  label: string;
  executions: number;
  latencyMs: number;
}

export function buildTrafficSeriesFromLogs(
  logs: ExecutionLog[],
  timeframe: TimeframeKey,
  nowMs = Date.now()
): TrafficBucket[] {
  const bucketCount = timeframe === '1H' ? 12 : timeframe === '24H' ? 12 : 7;
  const bucketSpanMs =
    timeframe === '1H'
      ? 5 * 60 * 1000
      : timeframe === '24H'
      ? 2 * 60 * 60 * 1000
      : 24 * 60 * 60 * 1000;

  const endMs = nowMs;
  const startMs = endMs - bucketCount * bucketSpanMs;

  const buckets = Array.from({ length: bucketCount }, (_, i) => {
    const bucketEnd = startMs + (i + 1) * bucketSpanMs;
    const d = new Date(bucketEnd);
    const label =
      timeframe === '7D'
        ? d.toLocaleDateString('en-US', { weekday: 'short' })
        : `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    return {
      label,
      executions: 0,
      totalLatency: 0,
    };
  });

  for (const log of logs) {
    const ts = parseLogTimeMs(log, nowMs);
    if (ts === null || ts < startMs || ts > endMs + bucketSpanMs) continue;
    const rawIdx = Math.floor((ts - startMs) / bucketSpanMs);
    const idx = Math.max(0, Math.min(bucketCount - 1, rawIdx));
    buckets[idx].executions += 1;
    buckets[idx].totalLatency += Math.max(0, log.latencyMs);
  }

  return buckets.map((b) => ({
    label: b.label,
    executions: b.executions,
    latencyMs: b.executions > 0 ? Math.round(b.totalLatency / b.executions) : 0,
  }));
}

export function buildSparklineFromValues(values: number[], targetLength = 8): number[] {
  if (values.length === 0) {
    return Array.from({ length: targetLength }, () => 0);
  }
  const ordered = [...values].reverse().slice(-targetLength);
  while (ordered.length < targetLength) {
    ordered.unshift(0);
  }
  return ordered;
}

export function generateApiKeyToken(seedHex?: string): {
  id: string;
  fullKey: string;
  maskedKey: string;
  prefix: string;
} {
  const randomPart =
    seedHex ||
    Array.from({ length: 24 }, () =>
      Math.floor(Math.random() * 16).toString(16)
    ).join('');
  const fullKey = `klyra_live_${randomPart}`;
  const prefix = `klyra_live_${randomPart.slice(0, 4)}`;
  const maskedKey = `${prefix}••••••••••••${randomPart.slice(-4)}`;
  const id = `key_${randomPart.slice(0, 8)}`;
  return { id, fullKey, maskedKey, prefix };
}

export function validateDeployStep(
  step: number,
  draft: DeployDraft
): { valid: boolean; errors: Record<string, string> } {
  const errors: Record<string, string> = {};

  if (step === 1) {
    if (!draft.name.trim() || draft.name.trim().length < 3) {
      errors.name = 'Agent name must be at least 3 characters.';
    }
    if (!/^(klyra|ac)_[a-z0-9_]{3,36}$/.test(draft.agentId.trim())) {
      errors.agentId =
        'Agent ID must start with klyra_ and contain lowercase letters, numbers, or underscores.';
    }
    if (!draft.description.trim() || draft.description.trim().length < 10) {
      errors.description = 'Provide a clear 1-sentence description (min 10 chars).';
    }
  } else if (step === 2) {
    if (!draft.systemInstructions.trim() || draft.systemInstructions.trim().length < 15) {
      errors.systemInstructions = 'System instructions must be at least 15 characters.';
    }
  } else if (step === 3) {
    if (!draft.model.trim()) {
      errors.model = 'Select a base inference model.';
    }
  } else if (step === 4) {
    if (Number.isNaN(draft.executionPriceUsd) || draft.executionPriceUsd < 0) {
      errors.executionPriceUsd = 'Execution price must be $0.00 or higher.';
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function validateAuthForm(
  mode: 'signin' | 'signup' | 'forgot',
  email: string,
  password: string,
  fullName?: string
): { valid: boolean; errors: Record<string, string> } {
  const errors: Record<string, string> = {};
  const emailTrim = email.trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailTrim)) {
    errors.email = 'Enter a valid work or developer email address.';
  }
  if (mode !== 'forgot') {
    if (password.length < 8) {
      errors.password = 'Password must be at least 8 characters.';
    }
  }
  if (mode === 'signup') {
    if (!fullName || fullName.trim().length < 2) {
      errors.fullName = 'Enter your name or organization handle.';
    }
  }
  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export const PLAN_CATALOG = {
  developer: {
    id: 'developer' as const,
    label: 'Developer',
    priceUsd: 0,
    priceInr: 0,
    creditsLimit: 10000,
    summary: '10k monthly credits · up to 5 agents',
  },
  pro: {
    id: 'pro' as const,
    label: 'Pro',
    priceUsd: 29,
    priceInr: 2499,
    creditsLimit: 250000,
    summary: '250k monthly credits · unlimited agents & webhooks',
  },
  enterprise: {
    id: 'enterprise' as const,
    label: 'Enterprise',
    priceUsd: 299,
    priceInr: 24999,
    creditsLimit: 1000000,
    summary: '1M monthly credits · dedicated microVMs & SLA',
  },
};

export const CREDIT_PACK_CATALOG = {
  pack_50k: {
    id: 'pack_50k' as const,
    label: '+50,000 Credits',
    credits: 50000,
    amountUsd: 9,
    amountInr: 799,
    note: 'Burst capacity for evals & staging',
  },
  pack_250k: {
    id: 'pack_250k' as const,
    label: '+250,000 Credits',
    credits: 250000,
    amountUsd: 39,
    amountInr: 3299,
    note: 'Production multi-agent pipelines',
  },
  pack_1m: {
    id: 'pack_1m' as const,
    label: '+1,000,000 Credits',
    credits: 1000000,
    amountUsd: 129,
    amountInr: 10999,
    note: 'High-volume metered workloads',
  },
};

export function calculateMarketplacePayout(agents: Agent[]): {
  publicAgentCount: number;
  grossRevenueUsd: number;
  platformFeeUsd: number;
  netCreatorPayoutUsd: number;
} {
  const publicAgents = agents.filter((a) => a.visibility === 'Public');
  const gross = publicAgents.reduce(
    (sum, a) => sum + a.executions24h * a.executionPriceUsd,
    0
  );
  const fee = Number((gross * 0.15).toFixed(4));
  const net = Number((gross - fee).toFixed(4));
  return {
    publicAgentCount: publicAgents.length,
    grossRevenueUsd: Number(gross.toFixed(4)),
    platformFeeUsd: fee,
    netCreatorPayoutUsd: net,
  };
}

export function computeObservabilitySummary(logs: ExecutionLog[]): {
  totalRuns: number;
  successRatePct: number;
  avgLatencyMs: number;
  totalCostUsd: number;
} {
  if (logs.length === 0) {
    return { totalRuns: 0, successRatePct: 100, avgLatencyMs: 0, totalCostUsd: 0 };
  }
  const okCount = logs.filter((l) => l.statusCode >= 200 && l.statusCode < 300).length;
  const totalLatency = logs.reduce((acc, l) => acc + l.latencyMs, 0);
  const totalCost = logs.reduce((acc, l) => acc + l.costUsd, 0);
  return {
    totalRuns: logs.length,
    successRatePct: Number(((okCount / logs.length) * 100).toFixed(1)),
    avgLatencyMs: Math.round(totalLatency / logs.length),
    totalCostUsd: Number(totalCost.toFixed(4)),
  };
}

export interface EnvValidationEntry {
  key: string;
  configured: boolean;
  fallbackActive: boolean;
  effectiveValue: string;
  severity: 'ok' | 'info' | 'warn';
  message: string;
}

export function validateClientEnv(env: {
  apiBaseUrl: string;
  runtimeEndpoint: string;
  defaultModel: string;
  supabaseUrl: string;
  supabaseAnonKey: string;
  razorpayKeyId: string;
}): EnvValidationEntry[] {
  return [
    {
      key: 'VITE_API_BASE_URL',
      configured: Boolean(env.apiBaseUrl),
      fallbackActive: !env.apiBaseUrl,
      effectiveValue: env.apiBaseUrl || 'Same-origin (/api)',
      severity: 'ok',
      message: env.apiBaseUrl
        ? 'Custom API gateway origin configured.'
        : 'Using safe same-origin Express proxy (/api/*).',
    },
    {
      key: 'VITE_RUNTIME_ENDPOINT',
      configured: Boolean(env.runtimeEndpoint),
      fallbackActive: !env.runtimeEndpoint,
      effectiveValue: env.runtimeEndpoint || 'Same-origin (/api/v1)',
      severity: 'ok',
      message: 'Public runtime base URL for generated cURL & SDK snippets.',
    },
    {
      key: 'VITE_DEFAULT_MODEL',
      configured: Boolean(env.defaultModel),
      fallbackActive: !env.defaultModel,
      effectiveValue: env.defaultModel || 'gemini-4-hydrogen',
      severity: 'ok',
      message: 'Default model identifier for Deploy Studio and Playground.',
    },
    {
      key: 'VITE_RAZORPAY_KEY_ID',
      configured: Boolean(env.razorpayKeyId),
      fallbackActive: !env.razorpayKeyId,
      effectiveValue: env.razorpayKeyId ? `${env.razorpayKeyId.slice(0, 12)}...` : 'Not configured',
      severity: env.razorpayKeyId ? 'ok' : 'warn',
      message: env.razorpayKeyId
        ? 'Public Razorpay Key ID loaded for browser Checkout.js.'
        : 'Set VITE_RAZORPAY_KEY_ID (and server RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET) to process paid Razorpay upgrades.',
    },
    {
      key: 'VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY',
      configured: Boolean(env.supabaseUrl && env.supabaseAnonKey),
      fallbackActive: !(env.supabaseUrl && env.supabaseAnonKey),
      effectiveValue:
        env.supabaseUrl && env.supabaseAnonKey ? 'Configured' : 'Local server persistence active',
      severity: 'info',
      message:
        env.supabaseUrl && env.supabaseAnonKey
          ? 'Supabase client endpoint configured.'
          : 'Optional Supabase keys unset; using built-in Express persistence store.',
    },
  ];
}
