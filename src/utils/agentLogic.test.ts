import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSparklineFromValues,
  buildTrafficSeriesFromLogs,
  calculateExecutionCost,
  calculateMarketplacePayout,
  computeDashboardKpis,
  computeObservabilitySummary,
  filterAgents,
  filterLogs,
  generateApiKeyToken,
  slugifyAgentId,
  validateAuthForm,
  validateClientEnv,
  validateDeployStep,
} from './agentLogic';
import type { Agent, DeployDraft, ExecutionLog } from '../types/agentcloud';

test('slugifyAgentId formats clean klyra_ identifiers', () => {
  assert.equal(slugifyAgentId('Market Research Agent'), 'klyra_market_research_agent_01');
  assert.equal(slugifyAgentId('klyra_billing_sync_02'), 'klyra_billing_sync_02');
  assert.equal(slugifyAgentId('ac_legacy_sync_02'), 'ac_legacy_sync_02');
  assert.equal(slugifyAgentId('   '), 'klyra_agent_01');
});

test('calculateExecutionCost computes compute, fee, and total deterministically', () => {
  const cost = calculateExecutionCost(1000, 500, 0.01);
  assert.equal(cost.computeCostUsd, 0.00045);
  assert.equal(cost.platformFeeUsd, 0.0008);
  assert.equal(cost.totalCostUsd, 0.01125);
});

test('filterAgents matches search query, visibility, and status', () => {
  const sample: Agent[] = [
    {
      id: 'klyra_research_01',
      workspaceId: 'klyra-production',
      name: 'Deep Research Analyst',
      description: 'Synthesizes market intelligence.',
      visibility: 'Public',
      status: 'Active',
      trustScore: 98,
      runtimeVersion: 'v2.4.1',
      model: 'gemini-4-hydrogen',
      systemInstructions: 'Research concisely.',
      tools: ['web_search'],
      memoryMode: 'Persistent',
      executionPriceUsd: 0.015,
      avgLatencyMs: 412,
      executions24h: 1200,
      successRate: 99.8,
      author: 'core-infra',
      updatedAt: '2m ago',
    },
    {
      id: 'klyra_audit_04',
      workspaceId: 'klyra-production',
      name: 'Security Auditor',
      description: 'Inspects IAM policies.',
      visibility: 'Private',
      status: 'Idle',
      trustScore: 99,
      runtimeVersion: 'v2.4.0',
      model: 'gemini-4-neon',
      systemInstructions: 'Audit policies.',
      tools: ['policy_eval'],
      memoryMode: 'Team',
      executionPriceUsd: 0.025,
      avgLatencyMs: 680,
      executions24h: 340,
      successRate: 99.4,
      author: 'sec-team',
      updatedAt: '1h ago',
    },
  ];

  assert.equal(filterAgents(sample, { search: 'research', visibility: 'All', status: 'All' }).length, 1);
  assert.equal(filterAgents(sample, { search: '', visibility: 'Private', status: 'All' }).length, 1);
  assert.equal(filterAgents(sample, { search: '', visibility: 'All', status: 'Active' }).length, 1);
});

test('filterLogs filters by status code and agentId', () => {
  const logs: ExecutionLog[] = [
    {
      id: 'ex_1001',
      workspaceId: 'klyra-production',
      agentId: 'klyra_research_01',
      agentName: 'Deep Research Analyst',
      statusCode: 200,
      latencyMs: 380,
      tokensIn: 512,
      tokensOut: 240,
      costUsd: 0.016,
      timestamp: '10:01:22',
      region: 'us-east-1',
      caller: 'api-key',
      requestPayload: {},
      responsePayload: {},
      traceSteps: [],
    },
    {
      id: 'ex_1002',
      workspaceId: 'klyra-production',
      agentId: 'klyra_audit_04',
      agentName: 'Security Auditor',
      statusCode: 429,
      latencyMs: 90,
      tokensIn: 120,
      tokensOut: 0,
      costUsd: 0,
      timestamp: '10:02:11',
      region: 'eu-west-1',
      caller: 'pipeline',
      requestPayload: {},
      responsePayload: {},
      traceSteps: [],
    },
  ];

  assert.equal(filterLogs(logs, { status: 429, agentId: 'All', search: '' }).length, 1);
  assert.equal(filterLogs(logs, { status: 'All', agentId: 'klyra_research_01', search: '' }).length, 1);
});

test('computeDashboardKpis aggregates active agents and latency accurately', () => {
  const agents: Agent[] = [
    {
      id: 'klyra_a_01',
      workspaceId: 'klyra-production',
      name: 'Agent A',
      description: 'Desc',
      visibility: 'Public',
      status: 'Active',
      trustScore: 98,
      runtimeVersion: 'v2.4.1',
      model: 'gemini-4-hydrogen',
      systemInstructions: 'Test instructions',
      tools: [],
      memoryMode: 'Stateless',
      executionPriceUsd: 0.01,
      avgLatencyMs: 300,
      executions24h: 100,
      successRate: 99,
      author: 'me',
      updatedAt: 'now',
    },
  ];
  const kpis = computeDashboardKpis(agents, []);
  assert.equal(kpis.activeAgents, 1);
  assert.equal(kpis.totalExecutions24h, 100);
  assert.equal(kpis.avgLatencyMs, 300);
});

test('buildTrafficSeriesFromLogs buckets real logs accurately and handles empty state', () => {
  const now = Date.UTC(2026, 10, 30, 12, 0, 0);
  const emptyBuckets = buildTrafficSeriesFromLogs([], '24H', now);
  assert.equal(emptyBuckets.length, 12);
  assert.equal(emptyBuckets.every((b) => b.executions === 0 && b.latencyMs === 0), true);

  const sampleLogs: ExecutionLog[] = [
    {
      id: 'ex_a',
      workspaceId: 'klyra-production',
      agentId: 'klyra_a_01',
      agentName: 'Agent A',
      statusCode: 200,
      latencyMs: 240,
      tokensIn: 100,
      tokensOut: 50,
      costUsd: 0.01,
      timestamp: '11:46:00',
      createdAtIso: new Date(now - 14 * 60 * 1000).toISOString(),
      region: 'us-east-1',
      caller: 'console',
      requestPayload: {},
      responsePayload: {},
      traceSteps: [],
    },
    {
      id: 'ex_b',
      workspaceId: 'klyra-production',
      agentId: 'klyra_a_01',
      agentName: 'Agent A',
      statusCode: 200,
      latencyMs: 360,
      tokensIn: 100,
      tokensOut: 50,
      costUsd: 0.01,
      timestamp: '11:48:00',
      createdAtIso: new Date(now - 12 * 60 * 1000).toISOString(),
      region: 'us-east-1',
      caller: 'console',
      requestPayload: {},
      responsePayload: {},
      traceSteps: [],
    },
  ];

  const series = buildTrafficSeriesFromLogs(sampleLogs, '1H', now);
  const totalExecs = series.reduce((sum, b) => sum + b.executions, 0);
  assert.equal(totalExecs, 2);
  const populated = series.find((b) => b.executions > 0);
  assert.ok(populated);
  assert.equal(populated.latencyMs, 300);
});

test('buildSparklineFromValues pads empty and short series deterministically', () => {
  assert.deepEqual(buildSparklineFromValues([], 4), [0, 0, 0, 0]);
  assert.deepEqual(buildSparklineFromValues([20, 10], 4), [0, 0, 10, 20]);
});

test('generateApiKeyToken builds klyra_live_ key with masked display', () => {
  const token = generateApiKeyToken('a1b2c3d4e5f67890abcdef12');
  assert.equal(token.fullKey, 'klyra_live_a1b2c3d4e5f67890abcdef12');
  assert.ok(token.maskedKey.startsWith('klyra_live_a1b2'));
  assert.ok(token.maskedKey.endsWith('ef12'));
});

test('validateDeployStep validates each step strictly', () => {
  const invalidDraft: DeployDraft = {
    name: 'A',
    agentId: 'bad_id',
    description: 'short',
    visibility: 'Private',
    systemInstructions: 'too short',
    model: '',
    tools: [],
    memoryMode: 'Stateless',
    executionPriceUsd: -1,
  };

  assert.equal(validateDeployStep(1, invalidDraft).valid, false);
  assert.equal(validateDeployStep(2, invalidDraft).valid, false);
  assert.equal(validateDeployStep(3, invalidDraft).valid, false);
  assert.equal(validateDeployStep(4, invalidDraft).valid, false);

  const validDraft: DeployDraft = {
    name: 'Invoice Extractor',
    agentId: 'klyra_invoice_extractor_01',
    description: 'Extracts line items and tax totals from PDF invoices.',
    visibility: 'Team',
    systemInstructions: 'You parse structured invoice line items and return verified JSON.',
    model: 'gemini-4-hydrogen',
    tools: ['code_exec'],
    memoryMode: 'Persistent',
    executionPriceUsd: 0.008,
  };

  assert.equal(validateDeployStep(1, validDraft).valid, true);
  assert.equal(validateDeployStep(2, validDraft).valid, true);
  assert.equal(validateDeployStep(3, validDraft).valid, true);
  assert.equal(validateDeployStep(4, validDraft).valid, true);
});

test('validateAuthForm checks email, password length, and signup name', () => {
  assert.equal(validateAuthForm('signin', 'bad-email', '123').valid, false);
  assert.equal(validateAuthForm('signin', 'dev@klyra.cloud', 'supersecret').valid, true);
  assert.equal(validateAuthForm('signup', 'dev@klyra.cloud', 'supersecret', '').valid, false);
  assert.equal(validateAuthForm('forgot', 'dev@klyra.cloud', '').valid, true);
});

test('calculateMarketplacePayout computes 85% creator payout only on Public agents', () => {
  const sample: Agent[] = [
    {
      id: 'klyra_pub_01',
      workspaceId: 'klyra-production',
      name: 'Public Agent',
      description: 'Public monetization test',
      visibility: 'Public',
      status: 'Active',
      trustScore: 98,
      runtimeVersion: 'v2.4.1',
      model: 'gemini-4-hydrogen',
      systemInstructions: 'Return concise answers.',
      tools: [],
      memoryMode: 'Stateless',
      executionPriceUsd: 0.02,
      avgLatencyMs: 250,
      executions24h: 1000,
      successRate: 99.5,
      author: 'me',
      updatedAt: 'now',
    },
    {
      id: 'klyra_priv_01',
      workspaceId: 'klyra-production',
      name: 'Private Agent',
      description: 'Internal only',
      visibility: 'Private',
      status: 'Active',
      trustScore: 98,
      runtimeVersion: 'v2.4.1',
      model: 'gemini-4-hydrogen',
      systemInstructions: 'Return concise answers.',
      tools: [],
      memoryMode: 'Stateless',
      executionPriceUsd: 0.1,
      avgLatencyMs: 250,
      executions24h: 500,
      successRate: 100,
      author: 'me',
      updatedAt: 'now',
    },
  ];
  const payout = calculateMarketplacePayout(sample);
  assert.equal(payout.publicAgentCount, 1);
  assert.equal(payout.grossRevenueUsd, 20);
  assert.equal(payout.platformFeeUsd, 3);
  assert.equal(payout.netCreatorPayoutUsd, 17);
});

test('computeObservabilitySummary computes success rate, avg latency, and cost', () => {
  const logs: ExecutionLog[] = [
    {
      id: 'ex_1',
      workspaceId: 'klyra-production',
      agentId: 'klyra_pub_01',
      agentName: 'Public Agent',
      statusCode: 200,
      latencyMs: 200,
      tokensIn: 100,
      tokensOut: 100,
      costUsd: 0.01,
      timestamp: '10:00:00',
      region: 'us-east-1',
      caller: 'api',
      requestPayload: {},
      responsePayload: {},
      traceSteps: [],
    },
    {
      id: 'ex_2',
      workspaceId: 'klyra-production',
      agentId: 'klyra_pub_01',
      agentName: 'Public Agent',
      statusCode: 503,
      latencyMs: 400,
      tokensIn: 100,
      tokensOut: 0,
      costUsd: 0,
      timestamp: '10:01:00',
      region: 'us-east-1',
      caller: 'api',
      requestPayload: {},
      responsePayload: {},
      traceSteps: [],
    },
  ];
  const summary = computeObservabilitySummary(logs);
  assert.equal(summary.totalRuns, 2);
  assert.equal(summary.successRatePct, 50);
  assert.equal(summary.avgLatencyMs, 300);
  assert.equal(summary.totalCostUsd, 0.01);
});

test('validateClientEnv reports missing VITE_RAZORPAY_KEY_ID warning and safe fallbacks', () => {
  const entries = validateClientEnv({
    apiBaseUrl: '',
    runtimeEndpoint: 'https://api.klyra.cloud/v1',
    defaultModel: 'gemini-4-hydrogen',
    supabaseUrl: '',
    supabaseAnonKey: '',
    razorpayKeyId: '',
  });
  const rzp = entries.find((e) => e.key === 'VITE_RAZORPAY_KEY_ID');
  assert.ok(rzp);
  assert.equal(rzp.configured, false);
  assert.equal(rzp.severity, 'warn');
  const api = entries.find((e) => e.key === 'VITE_API_BASE_URL');
  assert.ok(api);
  assert.equal(api.fallbackActive, true);
});
