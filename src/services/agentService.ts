import type {
  Agent,
  ApiKeyRecord,
  ExecutionLog,
  MemoryMode,
  MemoryRecord,
  PipelineEdge,
  PipelineNode,
  WebhookConfig,
  WorkspaceSettings,
} from '../types/agentcloud';
import { authService } from './authService';
import { appConfig } from './config';
import type { WorkspaceStateBundle } from './storageService';

export interface HealthTelemetry {
  status: string;
  runtime: string;
  geminiConfigured: boolean;
  registeredUsers: number;
  persistedAgents: number;
  persistedExecutions: number;
  pingMs: number;
  timestamp: string;
}

async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...authService.getAuthHeaders(),
    ...((init.headers as Record<string, string>) || {}),
  };

  const res = await fetch(`${appConfig.apiBaseUrl}${path}`, {
    ...init,
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      (data as { error?: string }).error || `Request failed with HTTP ${res.status}`
    );
  }
  return data as T;
}

export const agentService = {
  async fetchHealthTelemetry(): Promise<HealthTelemetry> {
    const start = performance.now();
    const res = await fetch(`${appConfig.apiBaseUrl}/api/health`);
    const pingMs = Math.max(1, Math.round(performance.now() - start));
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error((data as { error?: string }).error || `Health check failed (${res.status})`);
    }
    return {
      ...(data as Omit<HealthTelemetry, 'pingMs'>),
      pingMs,
    };
  },

  async fetchProductionWorkspace(): Promise<WorkspaceStateBundle> {
    return apiRequest<WorkspaceStateBundle>('/api/workspace');
  },

  async deployAgent(agent: Agent): Promise<Agent> {
    return apiRequest<Agent>('/api/agents', {
      method: 'POST',
      body: JSON.stringify(agent),
    });
  },

  async recordExecutionLog(
    log: ExecutionLog
  ): Promise<{ log: ExecutionLog; settings?: WorkspaceSettings }> {
    return apiRequest<{ log: ExecutionLog; settings?: WorkspaceSettings }>('/api/logs', {
      method: 'POST',
      body: JSON.stringify(log),
    });
  },

  async createMemoryNamespace(payload: {
    namespace: string;
    mode: Exclude<MemoryMode, 'Stateless'>;
    agentId: string;
    key: string;
    summary: string;
  }): Promise<MemoryRecord> {
    return apiRequest<MemoryRecord>('/api/memory', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async deleteMemoryNamespace(id: string): Promise<void> {
    await apiRequest<{ deleted: boolean }>(`/api/memory/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  async addPipelineNode(
    node: PipelineNode,
    edge?: PipelineEdge
  ): Promise<{ node: PipelineNode; edge: PipelineEdge | null }> {
    return apiRequest<{ node: PipelineNode; edge: PipelineEdge | null }>('/api/network/nodes', {
      method: 'POST',
      body: JSON.stringify({ node, edge }),
    });
  },

  async createApiKey(
    name: string,
    scope: 'full-access' | 'runtime-only' | 'read-only'
  ): Promise<{ record: ApiKeyRecord; plaintextKey: string }> {
    return apiRequest<{ record: ApiKeyRecord; plaintextKey: string }>('/api/keys', {
      method: 'POST',
      body: JSON.stringify({ name, scope }),
    });
  },

  async revokeApiKey(id: string): Promise<void> {
    await apiRequest<ApiKeyRecord>(`/api/keys/${encodeURIComponent(id)}/revoke`, {
      method: 'POST',
    });
  },

  async createWebhook(url: string, events: string[]): Promise<WebhookConfig> {
    return apiRequest<WebhookConfig>('/api/webhooks', {
      method: 'POST',
      body: JSON.stringify({ url, events }),
    });
  },

  async toggleWebhook(id: string): Promise<void> {
    await apiRequest<WebhookConfig>(`/api/webhooks/${encodeURIComponent(id)}/toggle`, {
      method: 'PATCH',
    });
  },

  async updateWorkspaceSettings(
    patch: Partial<WorkspaceSettings>
  ): Promise<WorkspaceSettings> {
    return apiRequest<WorkspaceSettings>('/api/workspace/settings', {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
  },
};
