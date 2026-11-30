import type {
  Agent,
  ApiKeyRecord,
  BillingTransaction,
  ExecutionLog,
  MemoryRecord,
  PipelineEdge,
  PipelineNode,
  WebhookConfig,
  WorkspaceSettings,
} from '../types/agentcloud';

export interface WorkspaceStateBundle {
  agents: Agent[];
  logs: ExecutionLog[];
  memoryRecords: MemoryRecord[];
  pipelineNodes: PipelineNode[];
  pipelineEdges: PipelineEdge[];
  apiKeys: ApiKeyRecord[];
  webhooks: WebhookConfig[];
  billingTransactions: BillingTransaction[];
  settings: WorkspaceSettings;
}

export function createEmptyWorkspaceState(): WorkspaceStateBundle {
  return {
    agents: [],
    logs: [],
    memoryRecords: [],
    pipelineNodes: [],
    pipelineEdges: [],
    apiKeys: [],
    webhooks: [],
    billingTransactions: [],
    settings: {
      region: 'us-east-1',
      concurrencyLimit: 120,
      selectedPlan: 'developer',
      computeCreditsUsed: 0,
      computeCreditsLimit: 10000,
    },
  };
}
