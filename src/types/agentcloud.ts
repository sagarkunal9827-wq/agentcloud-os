export type AppView = 'landing' | 'auth' | 'console';

export type ConsoleRoute =
  | 'overview'
  | 'registry'
  | 'deploy'
  | 'playground'
  | 'observability'
  | 'network'
  | 'billing';

export type WorkspaceId = 'klyra-production';

export type AgentVisibility = 'Public' | 'Private' | 'Team';
export type AgentStatus = 'Active' | 'Idle' | 'Degraded';
export type MemoryMode = 'Stateless' | 'Persistent' | 'Shared' | 'Team';
export type TimeframeKey = '1H' | '24H' | '7D';
export type ThinkingLevelOption = 'MINIMAL' | 'LOW' | 'MEDIUM' | 'HIGH';

export interface AgentToolPermission {
  id: string;
  label: string;
  enabled: boolean;
}

export interface Agent {
  id: string; // e.g. klyra_research_01
  workspaceId: WorkspaceId;
  name: string;
  description: string;
  visibility: AgentVisibility;
  status: AgentStatus;
  trustScore: number; // 0-100
  runtimeVersion: string;
  model: string;
  systemInstructions: string;
  tools: string[];
  memoryMode: MemoryMode;
  executionPriceUsd: number; // price per call in USD
  avgLatencyMs: number;
  executions24h: number;
  successRate: number;
  author: string;
  updatedAt: string;
}

export interface TraceStep {
  id: string;
  label: string;
  service: string;
  durationMs: number;
  status: 'ok' | 'warn' | 'error';
  detail: string;
  tokensUsed?: number;
}

export type HttpStatusCode = number;

export interface ExecutionLog {
  id: string; // e.g. ex_9f2b4c10
  workspaceId: WorkspaceId;
  agentId: string;
  agentName: string;
  statusCode: HttpStatusCode;
  latencyMs: number;
  tokensIn: number;
  tokensOut: number;
  costUsd: number;
  timestamp: string;
  createdAtIso?: string;
  region: string;
  caller: string;
  requestPayload: Record<string, unknown>;
  responsePayload: Record<string, unknown>;
  traceSteps: TraceStep[];
}

export interface MemoryRecord {
  id: string;
  workspaceId: WorkspaceId;
  namespace: string;
  mode: Exclude<MemoryMode, 'Stateless'>;
  agentId: string;
  key: string;
  summary: string;
  vectorCount: number;
  sizeKb: number;
  ttl: string;
  updatedAt: string;
}

export interface PipelineNode {
  id: string;
  agentId: string;
  label: string;
  role: string;
  x: number;
  y: number;
  status: 'ready' | 'running' | 'completed' | 'error';
}

export interface PipelineEdge {
  id: string;
  from: string;
  to: string;
  contract: string;
}

export interface ApiKeyRecord {
  id: string;
  workspaceId: WorkspaceId;
  name: string;
  maskedKey: string;
  prefix: string;
  scope: 'full-access' | 'runtime-only' | 'read-only';
  lastUsed: string;
  createdAt: string;
  status: 'Active' | 'Revoked';
}

export interface WebhookConfig {
  id: string;
  workspaceId: WorkspaceId;
  url: string;
  events: string[];
  active: boolean;
  secretHint: string;
  deliveryRate: number;
}

export interface DeployDraft {
  name: string;
  agentId: string;
  description: string;
  visibility: AgentVisibility;
  systemInstructions: string;
  model: string;
  tools: string[];
  memoryMode: MemoryMode;
  executionPriceUsd: number;
}

export interface UserSession {
  id?: string;
  authenticated: boolean;
  name: string;
  email: string;
  role: string;
  avatarInitials: string;
}

export interface WorkspaceSettings {
  region: string;
  concurrencyLimit: number;
  selectedPlan: 'developer' | 'pro' | 'enterprise';
  computeCreditsUsed: number;
  computeCreditsLimit: number;
}

export type CreditPackId = 'pack_50k' | 'pack_250k' | 'pack_1m';

export interface BillingTransaction {
  id: string;
  workspaceId: WorkspaceId;
  type: 'plan_upgrade' | 'credit_topup';
  description: string;
  amountInr: number;
  amountUsd: number;
  creditsAdded: number;
  planTarget?: 'developer' | 'pro' | 'enterprise';
  razorpayOrderId: string;
  razorpayPaymentId?: string;
  status: 'created' | 'verified' | 'failed';
  mode: 'razorpay_live';
  createdAt: string;
  verifiedAt?: string;
}
