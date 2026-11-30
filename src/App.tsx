import { useState } from 'react';
import type {
  Agent,
  ApiKeyRecord,
  AppView,
  ConsoleRoute,
  ExecutionLog,
  MemoryMode,
  PipelineEdge,
  PipelineNode,
  UserSession,
  WorkspaceId,
} from './types/agentcloud';
import type { CheckoutCompletionResult } from './services/billingService';
import { authService } from './services/authService';
import { agentService } from './services/agentService';
import {
  createEmptyWorkspaceState,
  type WorkspaceStateBundle,
} from './services/storageService';
import { LandingPage } from './components/landing/LandingPage';
import { AuthPage } from './components/auth/AuthPage';
import { ConsoleShell } from './components/console/ConsoleShell';
import { DashboardView } from './components/console/DashboardView';
import { RegistryView } from './components/console/RegistryView';
import { DeployStudioView } from './components/console/DeployStudioView';
import { PlaygroundView } from './components/console/PlaygroundView';
import { ObservabilityView } from './components/console/ObservabilityView';
import { NetworkMemoryView } from './components/console/NetworkMemoryView';
import { BillingSettingsView } from './components/console/BillingSettingsView';

const EMPTY_SESSION: UserSession = {
  authenticated: false,
  name: '',
  email: '',
  role: '',
  avatarInitials: 'KL',
};

const WORKSPACE_ID: WorkspaceId = 'klyra-production';

export default function App() {
  const [appView, setAppView] = useState<AppView>('landing');
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');
  const [consoleRoute, setConsoleRoute] = useState<ConsoleRoute>('overview');
  const [pendingRoute, setPendingRoute] = useState<ConsoleRoute>('overview');

  const [session, setSession] = useState<UserSession>(EMPTY_SESSION);
  const [workspaceState, setWorkspaceState] = useState<WorkspaceStateBundle>(() =>
    createEmptyWorkspaceState()
  );
  const [workspaceLoading, setWorkspaceLoading] = useState(false);
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);

  const [playgroundAgentId, setPlaygroundAgentId] = useState<string | null>(null);
  const [inspectedAgentId, setInspectedAgentId] = useState<string | null>(null);
  const [inspectedLog, setInspectedLog] = useState<ExecutionLog | null>(null);

  const refreshProductionWorkspace = async () => {
    setWorkspaceLoading(true);
    setWorkspaceError(null);
    try {
      const bundle = await agentService.fetchProductionWorkspace();
      setWorkspaceState(bundle);
    } catch (err: unknown) {
      setWorkspaceError(
        err instanceof Error ? err.message : 'Failed to load workspace state from server.'
      );
    } finally {
      setWorkspaceLoading(false);
    }
  };

  const handleNavigateAuth = (
    mode: 'signin' | 'signup' = 'signin',
    targetRoute: ConsoleRoute = 'overview'
  ) => {
    setPendingRoute(targetRoute);
    setAuthMode(mode);
    setAppView('auth');
  };

  const handleLaunchConsole = (targetRoute: ConsoleRoute = 'overview') => {
    if (!session.authenticated || !authService.getToken()) {
      handleNavigateAuth('signup', targetRoute);
      return;
    }
    setConsoleRoute(targetRoute);
    setAppView('console');
  };

  const handleAuthenticate = async (newSession: UserSession) => {
    setSession(newSession);
    setWorkspaceError(null);
    setConsoleRoute(pendingRoute);
    setPendingRoute('overview');
    setAppView('console');
    await refreshProductionWorkspace();
  };

  const handleSignOut = () => {
    setSession(authService.signOut());
    setWorkspaceState(createEmptyWorkspaceState());
    setInspectedAgentId(null);
    setInspectedLog(null);
    setPlaygroundAgentId(null);
    setWorkspaceError(null);
    setAppView('landing');
  };

  const handleDeployAgent = async (agent: Agent) => {
    const created = await agentService.deployAgent(agent);
    setWorkspaceState((prev) => ({
      ...prev,
      agents: [created, ...prev.agents],
    }));
    setInspectedAgentId(created.id);
    setConsoleRoute('registry');
  };

  const handleCloneAgent = async (cloned: Agent) => {
    const created = await agentService.deployAgent(cloned);
    setWorkspaceState((prev) => ({
      ...prev,
      agents: [created, ...prev.agents],
    }));
  };

  const handleRecordExecution = async (log: ExecutionLog) => {
    const res = await agentService.recordExecutionLog(log);
    setWorkspaceState((prev) => {
      const tokenCredits = Math.max(
        1,
        Math.ceil((log.tokensIn + log.tokensOut) / 100)
      );
      return {
        ...prev,
        logs: [res.log, ...prev.logs],
        settings: res.settings ?? {
          ...prev.settings,
          computeCreditsUsed: Math.min(
            prev.settings.computeCreditsLimit,
            prev.settings.computeCreditsUsed + tokenCredits
          ),
        },
        agents: prev.agents.map((a) => {
          if (a.id !== log.agentId) return a;
          const nextCount = a.executions24h + 1;
          const nextLatency =
            a.executions24h === 0
              ? log.latencyMs
              : Math.round((a.avgLatencyMs * a.executions24h + log.latencyMs) / nextCount);
          return {
            ...a,
            executions24h: nextCount,
            avgLatencyMs: nextLatency,
            updatedAt: new Date().toISOString(),
          };
        }),
      };
    });
  };

  const handleAddPipelineNode = async (node: PipelineNode, edge?: PipelineEdge) => {
    const res = await agentService.addPipelineNode(node, edge);
    setWorkspaceState((prev) => ({
      ...prev,
      pipelineNodes: [...prev.pipelineNodes, res.node],
      pipelineEdges: res.edge ? [...prev.pipelineEdges, res.edge] : prev.pipelineEdges,
    }));
  };

  const handleUpdateNodeStatuses = (statusMap: Record<string, PipelineNode['status']>) => {
    setWorkspaceState((prev) => ({
      ...prev,
      pipelineNodes: prev.pipelineNodes.map((n) => ({
        ...n,
        status: statusMap[n.id] ?? n.status,
      })),
    }));
  };

  const handleAddMemoryRecord = async (payload: {
    namespace: string;
    mode: Exclude<MemoryMode, 'Stateless'>;
    agentId: string;
    key: string;
    summary: string;
  }) => {
    const created = await agentService.createMemoryNamespace(payload);
    setWorkspaceState((prev) => ({
      ...prev,
      memoryRecords: [created, ...prev.memoryRecords],
    }));
  };

  const handleDeleteMemoryRecord = async (id: string) => {
    await agentService.deleteMemoryNamespace(id);
    setWorkspaceState((prev) => ({
      ...prev,
      memoryRecords: prev.memoryRecords.filter((m) => m.id !== id),
    }));
  };

  const handleCreateApiKey = async (
    name: string,
    scope: 'full-access' | 'runtime-only' | 'read-only'
  ): Promise<{ record: ApiKeyRecord; plaintextKey: string }> => {
    const res = await agentService.createApiKey(name, scope);
    setWorkspaceState((prev) => ({
      ...prev,
      apiKeys: [res.record, ...prev.apiKeys],
    }));
    return res;
  };

  const handleRevokeApiKey = async (id: string) => {
    await agentService.revokeApiKey(id);
    setWorkspaceState((prev) => ({
      ...prev,
      apiKeys: prev.apiKeys.map((k) => (k.id === id ? { ...k, status: 'Revoked' } : k)),
    }));
  };

  const handleAddWebhook = async (url: string, events: string[]) => {
    const created = await agentService.createWebhook(url, events);
    setWorkspaceState((prev) => ({
      ...prev,
      webhooks: [created, ...prev.webhooks],
    }));
  };

  const handleToggleWebhook = async (id: string) => {
    await agentService.toggleWebhook(id);
    setWorkspaceState((prev) => ({
      ...prev,
      webhooks: prev.webhooks.map((w) => (w.id === id ? { ...w, active: !w.active } : w)),
    }));
  };

  const handleChangePlan = async (plan: 'developer' | 'pro' | 'enterprise') => {
    const updated = await agentService.updateWorkspaceSettings({ selectedPlan: plan });
    setWorkspaceState((prev) => ({
      ...prev,
      settings: updated,
    }));
  };

  const handleSaveWorkspaceSettings = async (patch: {
    region: string;
    concurrencyLimit: number;
  }) => {
    const updated = await agentService.updateWorkspaceSettings(patch);
    setWorkspaceState((prev) => ({
      ...prev,
      settings: updated,
    }));
  };

  const handleBillingCheckoutComplete = (result: CheckoutCompletionResult) => {
    setWorkspaceState((prev) => ({
      ...prev,
      billingTransactions: [
        result.transaction,
        ...prev.billingTransactions.filter((t) => t.id !== result.transaction.id),
      ],
      settings: result.settings ?? prev.settings,
    }));
  };

  if (appView === 'landing') {
    return (
      <LandingPage
        authenticated={session.authenticated}
        onNavigateAuth={handleNavigateAuth}
        onLaunchConsole={handleLaunchConsole}
      />
    );
  }

  if (appView === 'auth' || !session.authenticated) {
    return (
      <AuthPage
        initialMode={authMode}
        onBackToOverview={() => setAppView('landing')}
        onAuthenticated={handleAuthenticate}
      />
    );
  }

  return (
    <ConsoleShell
      workspaceId={WORKSPACE_ID}
      route={consoleRoute}
      onNavigate={(r) => setConsoleRoute(r)}
      session={session}
      onSignOut={handleSignOut}
      onGoLanding={() => setAppView('landing')}
      computeCreditsUsed={workspaceState.settings.computeCreditsUsed}
      computeCreditsLimit={workspaceState.settings.computeCreditsLimit}
      agents={workspaceState.agents}
      logs={workspaceState.logs}
      onRunAgentShortcut={(agentId) => {
        setPlaygroundAgentId(agentId);
        setConsoleRoute('playground');
      }}
    >
      {workspaceError && (
        <div className="mb-6 bg-[#0F1118] border border-[#F87171]/40 rounded-[12px] px-4 py-3 text-xs text-[#F87171] flex items-center justify-between gap-3">
          <span>{workspaceError}</span>
          <button
            type="button"
            onClick={refreshProductionWorkspace}
            className="px-3 py-1 bg-[#141722] text-white rounded-[6px] border border-[#272C3D] cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {workspaceLoading ? (
        <div className="bg-[#0F1118] border border-[#1C1F2A] rounded-[16px] p-12 text-center text-xs font-mono text-[#9298A8]">
          Synchronizing production workspace state...
        </div>
      ) : (
        <>
          {consoleRoute === 'overview' && (
            <DashboardView
              userName={session.name || 'Developer'}
              agents={workspaceState.agents}
              logs={workspaceState.logs}
              onRunAgent={(agentId) => {
                setPlaygroundAgentId(agentId);
                setConsoleRoute('playground');
              }}
              onInspectAgent={(agentId) => {
                setInspectedAgentId(agentId);
                setConsoleRoute('registry');
              }}
              onInspectLog={(log) => {
                setInspectedLog(log);
                setConsoleRoute('observability');
              }}
              onOpenDeploy={() => setConsoleRoute('deploy')}
              onNavigate={setConsoleRoute}
            />
          )}

          {consoleRoute === 'registry' && (
            <RegistryView
              agents={workspaceState.agents}
              selectedAgentId={inspectedAgentId}
              onSelectAgentId={setInspectedAgentId}
              onRunAgent={(agentId) => {
                setPlaygroundAgentId(agentId);
                setConsoleRoute('playground');
              }}
              onCloneAgent={handleCloneAgent}
              onOpenDeploy={() => setConsoleRoute('deploy')}
            />
          )}

          {consoleRoute === 'deploy' && (
            <DeployStudioView
              workspaceId={WORKSPACE_ID}
              authorName={session.name || 'Developer'}
              concurrencyLimit={workspaceState.settings.concurrencyLimit}
              onDeployAgent={handleDeployAgent}
            />
          )}

          {consoleRoute === 'playground' && (
            <PlaygroundView
              workspaceId={WORKSPACE_ID}
              agents={workspaceState.agents}
              initialAgentId={playgroundAgentId}
              onRecordExecution={handleRecordExecution}
              onOpenDeploy={() => setConsoleRoute('deploy')}
            />
          )}

          {consoleRoute === 'observability' && (
            <ObservabilityView
              logs={workspaceState.logs}
              agents={workspaceState.agents}
              inspectedLog={inspectedLog}
              onInspectLog={setInspectedLog}
            />
          )}

          {consoleRoute === 'network' && (
            <NetworkMemoryView
              workspaceId={WORKSPACE_ID}
              agents={workspaceState.agents}
              nodes={workspaceState.pipelineNodes}
              edges={workspaceState.pipelineEdges}
              memoryRecords={workspaceState.memoryRecords}
              onAddNode={handleAddPipelineNode}
              onUpdateNodeStatuses={handleUpdateNodeStatuses}
              onRecordExecution={handleRecordExecution}
              onAddMemoryRecord={handleAddMemoryRecord}
              onDeleteMemoryRecord={handleDeleteMemoryRecord}
              onOpenDeploy={() => setConsoleRoute('deploy')}
            />
          )}

          {consoleRoute === 'billing' && (
            <BillingSettingsView
              workspaceId={WORKSPACE_ID}
              session={session}
              agents={workspaceState.agents}
              logs={workspaceState.logs}
              apiKeys={workspaceState.apiKeys}
              webhooks={workspaceState.webhooks}
              billingTransactions={workspaceState.billingTransactions}
              settings={workspaceState.settings}
              onChangePlan={handleChangePlan}
              onBillingCheckoutComplete={handleBillingCheckoutComplete}
              onCreateApiKey={handleCreateApiKey}
              onRevokeApiKey={handleRevokeApiKey}
              onAddWebhook={handleAddWebhook}
              onToggleWebhook={handleToggleWebhook}
              onSaveWorkspaceSettings={handleSaveWorkspaceSettings}
            />
          )}
        </>
      )}
    </ConsoleShell>
  );
}
