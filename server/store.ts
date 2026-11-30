import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import type {
  Agent,
  ApiKeyRecord,
  BillingTransaction,
  ExecutionLog,
  MemoryRecord,
  PipelineEdge,
  PipelineNode,
  WebhookConfig,
} from '../src/types/agentcloud';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.resolve(__dirname, '..', '.data');
const DB_PATH = path.resolve(DATA_DIR, 'klyra-db.json');

export interface StoredUser {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  role: string;
  createdAt: string;
}

export interface StoredApiKey extends ApiKeyRecord {
  keyHash: string;
}

export interface WorkspaceSettingsRecord {
  userId: string;
  region: string;
  concurrencyLimit: number;
  selectedPlan: 'developer' | 'pro' | 'enterprise';
  computeCreditsUsed: number;
  computeCreditsLimit: number;
}

export interface UserWorkspaceData {
  agents: Array<Agent & { ownerId: string }>;
  logs: Array<ExecutionLog & { ownerId: string }>;
  memoryRecords: Array<MemoryRecord & { ownerId: string }>;
  pipelineNodes: Array<PipelineNode & { ownerId: string }>;
  pipelineEdges: Array<PipelineEdge & { ownerId: string }>;
  apiKeys: Array<StoredApiKey & { ownerId: string }>;
  webhooks: Array<WebhookConfig & { ownerId: string }>;
  billingTransactions: Array<BillingTransaction & { ownerId: string }>;
  settings: WorkspaceSettingsRecord[];
}

interface DatabaseSchema {
  users: StoredUser[];
  data: UserWorkspaceData;
}

function emptyDb(): DatabaseSchema {
  return {
    users: [],
    data: {
      agents: [],
      logs: [],
      memoryRecords: [],
      pipelineNodes: [],
      pipelineEdges: [],
      apiKeys: [],
      webhooks: [],
      billingTransactions: [],
      settings: [],
    },
  };
}

function ensureDataDir(): void {
  if (!DB_PATH.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Database path escapes confined data directory.');
  }
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

export function readDb(): DatabaseSchema {
  ensureDataDir();
  if (!fs.existsSync(DB_PATH)) {
    const initial = emptyDb();
    writeDb(initial);
    return initial;
  }
  try {
    const raw = fs.readFileSync(DB_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<DatabaseSchema>;
    const base = emptyDb();
    return {
      users: Array.isArray(parsed.users) ? parsed.users : [],
      data: {
        agents: parsed.data?.agents ?? base.data.agents,
        logs: parsed.data?.logs ?? base.data.logs,
        memoryRecords: parsed.data?.memoryRecords ?? base.data.memoryRecords,
        pipelineNodes: parsed.data?.pipelineNodes ?? base.data.pipelineNodes,
        pipelineEdges: parsed.data?.pipelineEdges ?? base.data.pipelineEdges,
        apiKeys: parsed.data?.apiKeys ?? base.data.apiKeys,
        webhooks: parsed.data?.webhooks ?? base.data.webhooks,
        billingTransactions:
          parsed.data?.billingTransactions ?? base.data.billingTransactions,
        settings: parsed.data?.settings ?? base.data.settings,
      },
    };
  } catch {
    return emptyDb();
  }
}

export function writeDb(db: DatabaseSchema): void {
  ensureDataDir();
  const tmpPath = `${DB_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmpPath, DB_PATH);
}

export function getOrCreateUserSettings(
  db: DatabaseSchema,
  userId: string
): WorkspaceSettingsRecord {
  let found = db.data.settings.find((s) => s.userId === userId);
  if (!found) {
    found = {
      userId,
      region: 'us-east-1',
      concurrencyLimit: 120,
      selectedPlan: 'developer',
      computeCreditsUsed: 0,
      computeCreditsLimit: 10000,
    };
    db.data.settings.push(found);
    writeDb(db);
  }
  return found;
}
