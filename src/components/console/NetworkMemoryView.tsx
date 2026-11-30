import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Check,
  Database,
  GitBranch,
  Play,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import type {
  Agent,
  ExecutionLog,
  MemoryMode,
  MemoryRecord,
  PipelineEdge,
  PipelineNode,
  WorkspaceId,
} from '../../types/agentcloud';
import { executeAgentRun } from '../../services/executionService';

interface PipelineStageOutput {
  nodeId: string;
  agentId: string;
  label: string;
  status: 'ok' | 'error';
  output: string;
  latencyMs: number;
}

interface NetworkMemoryViewProps {
  workspaceId: WorkspaceId;
  agents: Agent[];
  nodes: PipelineNode[];
  edges: PipelineEdge[];
  memoryRecords: MemoryRecord[];
  onAddNode: (node: PipelineNode, edge?: PipelineEdge) => Promise<void>;
  onUpdateNodeStatuses: (statusMap: Record<string, PipelineNode['status']>) => void;
  onRecordExecution: (log: ExecutionLog) => Promise<void>;
  onAddMemoryRecord: (payload: {
    namespace: string;
    mode: Exclude<MemoryMode, 'Stateless'>;
    agentId: string;
    key: string;
    summary: string;
  }) => Promise<void>;
  onDeleteMemoryRecord: (id: string) => Promise<void>;
  onOpenDeploy: () => void;
}

export function NetworkMemoryView({
  workspaceId,
  agents,
  nodes,
  edges,
  memoryRecords,
  onAddNode,
  onUpdateNodeStatuses,
  onRecordExecution,
  onAddMemoryRecord,
  onDeleteMemoryRecord,
  onOpenDeploy,
}: NetworkMemoryViewProps) {
  const [selectedAgentToAdd, setSelectedAgentToAdd] = useState(agents[0]?.id ?? '');
  const [pipelineInput, setPipelineInput] = useState(
    'Analyze system architecture bottlenecks and produce a concise briefing.'
  );
  const [pipelineRunning, setPipelineRunning] = useState(false);
  const [pipelineMessage, setPipelineMessage] = useState<string | null>(null);
  const [pipelineOutputs, setPipelineOutputs] = useState<PipelineStageOutput[]>([]);
  const [networkError, setNetworkError] = useState<string | null>(null);
  const [addingNode, setAddingNode] = useState(false);

  const [newNs, setNewNs] = useState('');
  const [newMode, setNewMode] = useState<Exclude<MemoryMode, 'Stateless'>>('Persistent');
  const [newKey, setNewKey] = useState('');
  const [newSummary, setNewSummary] = useState('');
  const [creatingMem, setCreatingMem] = useState(false);
  const [deletingMemId, setDeletingMemId] = useState<string | null>(null);
  const [memoryError, setMemoryError] = useState<string | null>(null);

  useEffect(() => {
    if (agents.length === 0) {
      setSelectedAgentToAdd('');
    } else if (!agents.some((a) => a.id === selectedAgentToAdd)) {
      setSelectedAgentToAdd(agents[0].id);
    }
  }, [agents, selectedAgentToAdd]);

  const handleRunPipeline = async () => {
    if (nodes.length === 0 || pipelineRunning) return;
    if (!pipelineInput.trim()) {
      setNetworkError('Enter an initial pipeline input prompt before running the DAG.');
      return;
    }

    setPipelineRunning(true);
    setNetworkError(null);
    setPipelineOutputs([]);
    setPipelineMessage('Executing DAG pipeline sequentially...');

    const statusMap: Record<string, PipelineNode['status']> = {};
    nodes.forEach((n) => {
      statusMap[n.id] = 'ready';
    });
    onUpdateNodeStatuses({ ...statusMap });

    let currentInput = pipelineInput.trim();
    const collectedOutputs: PipelineStageOutput[] = [];

    try {
      for (let i = 0; i < nodes.length; i += 1) {
        const node = nodes[i];
        statusMap[node.id] = 'running';
        onUpdateNodeStatuses({ ...statusMap });

        const agent = agents.find((a) => a.id === node.agentId);
        if (!agent) {
          statusMap[node.id] = 'error';
          onUpdateNodeStatuses({ ...statusMap });
          setNetworkError(`Agent "${node.agentId}" is no longer deployed in this workspace.`);
          setPipelineMessage(null);
          return;
        }

        const result = await executeAgentRun({
          agent,
          input: currentInput,
          inputFormat: 'text',
          thinkingLevel: 'LOW',
          maxTokens: 1024,
          timeoutMs: 25000,
          caller: 'dag_pipeline',
          onTokenChunk: () => {},
        });

        try {
          await onRecordExecution(result.log);
        } catch {
          // Execution still ran; continue reporting pipeline outcome.
        }

        if (result.error) {
          statusMap[node.id] = 'error';
          onUpdateNodeStatuses({ ...statusMap });
          collectedOutputs.push({
            nodeId: node.id,
            agentId: agent.id,
            label: node.label,
            status: 'error',
            output: `HTTP ${result.log.statusCode}: ${result.error}`,
            latencyMs: result.log.latencyMs,
          });
          setPipelineOutputs([...collectedOutputs]);
          setNetworkError(`Stage "${node.label}" failed (HTTP ${result.log.statusCode}): ${result.error}`);
          setPipelineMessage(null);
          return;
        }

        statusMap[node.id] = 'completed';
        onUpdateNodeStatuses({ ...statusMap });
        const stageText = result.outputText || '(empty output)';
        collectedOutputs.push({
          nodeId: node.id,
          agentId: agent.id,
          label: node.label,
          status: 'ok',
          output: stageText,
          latencyMs: result.log.latencyMs,
        });
        setPipelineOutputs([...collectedOutputs]);
        currentInput = result.outputText || currentInput;
      }

      setPipelineMessage(`Pipeline completed across ${nodes.length} stage${nodes.length === 1 ? '' : 's'}`);
    } finally {
      setPipelineRunning(false);
    }
  };

  const handleAppendNode = async () => {
    const agent = agents.find((a) => a.id === selectedAgentToAdd) ?? agents[0];
    if (!agent || addingNode) return;

    const nodeId = `node_${Date.now().toString(36)}`;
    const lastNode = nodes[nodes.length - 1];
    const newNode: PipelineNode = {
      id: nodeId,
      agentId: agent.id,
      label: agent.name,
      role: `${agent.memoryMode} stage`,
      x: (lastNode?.x ?? 40) + 280,
      y: 90,
      status: 'ready',
    };
    const newEdge: PipelineEdge | undefined = lastNode
      ? {
          id: `edge_${Date.now().toString(36)}`,
          from: lastNode.id,
          to: nodeId,
          contract: 'Typed JSON Handoff',
        }
      : undefined;

    setAddingNode(true);
    setNetworkError(null);
    try {
      await onAddNode(newNode, newEdge);
    } catch (err: unknown) {
      setNetworkError(err instanceof Error ? err.message : 'Failed to append pipeline stage.');
    } finally {
      setAddingNode(false);
    }
  };

  const handleCreateMemory = async (e: FormEvent) => {
    e.preventDefault();
    setMemoryError(null);
    if (!newNs.trim() || !newKey.trim()) {
      setMemoryError('Namespace ID and Primary Key are required.');
      return;
    }

    setCreatingMem(true);
    try {
      await onAddMemoryRecord({
        namespace: newNs.trim(),
        mode: newMode,
        agentId: agents[0]?.id ?? 'workspace_default',
        key: newKey.trim(),
        summary: newSummary.trim() || 'Structured vector context namespace.',
      });
      setNewNs('');
      setNewKey('');
      setNewSummary('');
    } catch (err: unknown) {
      setMemoryError(err instanceof Error ? err.message : 'Failed to register memory namespace.');
    } finally {
      setCreatingMem(false);
    }
  };

  const handleDeleteMemory = async (id: string) => {
    setDeletingMemId(id);
    setMemoryError(null);
    try {
      await onDeleteMemoryRecord(id);
    } catch (err: unknown) {
      setMemoryError(err instanceof Error ? err.message : 'Failed to delete memory namespace.');
    } finally {
      setDeletingMemId(null);
    }
  };

  const persistentKb = memoryRecords
    .filter((m) => m.mode === 'Persistent')
    .reduce((a, m) => a + m.sizeKb, 0);
  const sharedKb = memoryRecords
    .filter((m) => m.mode === 'Shared')
    .reduce((a, m) => a + m.sizeKb, 0);
  const teamKb = memoryRecords
    .filter((m) => m.mode === 'Team')
    .reduce((a, m) => a + m.sizeKb, 0);
  const totalKb = Math.max(1, persistentKb + sharedKb + teamKb);

  return (
    <div className="space-y-8">
      {/* Section 1: Agent Network Visual Pipeline Builder */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-semibold tracking-tight text-white">
              Agent Network & Memory Cloud
            </h1>
            <p className="text-sm text-[#9298A8] mt-0.5">
              Connect autonomous agents in {workspaceId} into typed handoff pipelines and manage
              scoped vector memory.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            {agents.length > 0 ? (
              <>
                <select
                  aria-label="Select agent to add to pipeline"
                  value={selectedAgentToAdd}
                  onChange={(e) => setSelectedAgentToAdd(e.target.value)}
                  className="px-3 py-2 text-xs font-mono bg-[#0F1118] border border-[#1C1F2A] rounded-[8px] text-white"
                >
                  {agents.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.id}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={handleAppendNode}
                  disabled={addingNode}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-[#141722] hover:bg-[#1B1F30] disabled:opacity-60 text-white border border-[#272C3D] rounded-[8px] cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {addingNode ? 'Adding...' : 'Add Stage'}
                </button>
                <button
                  type="button"
                  onClick={handleRunPipeline}
                  disabled={pipelineRunning || nodes.length === 0}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#8B5CF6] hover:bg-[#7C3AED] disabled:opacity-50 text-white rounded-[8px] cursor-pointer"
                >
                  {pipelineRunning ? (
                    <>
                      <RotateCcw className="w-3.5 h-3.5 animate-spin" />
                      Running DAG...
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5" />
                      Run Pipeline
                    </>
                  )}
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={onOpenDeploy}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#8B5CF6] hover:bg-[#7C3AED] text-white rounded-[8px] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Deploy Agent First
              </button>
            )}
          </div>
        </div>

        {networkError && (
          <div className="bg-[#08090D] border border-[#F87171]/40 rounded-[10px] px-4 py-2.5 text-xs text-[#F87171] flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{networkError}</span>
          </div>
        )}

        {nodes.length > 0 && (
          <div className="bg-[#0F1118] border border-[#1C1F2A] rounded-[14px] p-4">
            <label htmlFor="dag-pipeline-input" className="block text-xs text-[#9298A8] mb-1.5">
              Pipeline Entry Payload (passed sequentially across stages)
            </label>
            <input
              id="dag-pipeline-input"
              type="text"
              value={pipelineInput}
              onChange={(e) => setPipelineInput(e.target.value)}
              disabled={pipelineRunning}
              placeholder="Enter initial prompt or context payload for Stage 1..."
              className="w-full px-3.5 py-2 text-xs font-mono bg-[#08090D] border border-[#1C1F2A] focus:border-[#EC4899] rounded-[8px] text-white focus:outline-none"
            />
          </div>
        )}

        {/* Visual Node-and-Connector Canvas */}
        <div className="bg-[#0F1118] border border-[#1C1F2A] rounded-[16px] p-6 overflow-x-auto">
          <div className="flex items-center justify-between pb-4 mb-5 border-b border-[#1C1F2A]">
            <div className="flex items-center gap-2 text-xs font-mono text-[#9298A8]">
              <GitBranch className="w-4 h-4 text-[#EC4899]" />
              <span>dag_orchestration_v2</span>
              <span>·</span>
              <span>{nodes.length} nodes</span>
              <span>·</span>
              <span>{edges.length} edges</span>
            </div>
            {pipelineMessage && (
              <span className="text-xs font-mono text-[#34D399]">{pipelineMessage}</span>
            )}
          </div>

          {nodes.length === 0 ? (
            <div className="py-10 text-center text-xs text-[#9298A8]">
              {agents.length === 0
                ? 'Deploy an agent to your workspace before composing a multi-agent DAG pipeline.'
                : 'No pipeline stages added yet. Select an agent above and click "Add Stage".'}
            </div>
          ) : (
            <div className="flex items-center gap-3 min-w-max py-4">
              {nodes.map((node, index) => {
                const outgoingEdge = edges.find((e) => e.from === node.id);
                return (
                  <div key={node.id} className="flex items-center gap-3">
                    <div
                      className={`w-60 rounded-[12px] border p-4 transition-colors ${
                        node.status === 'running'
                          ? 'bg-[#141726] border-[#EC4899]'
                          : node.status === 'completed'
                          ? 'bg-[#08090D] border-[#34D399]/60'
                          : node.status === 'error'
                          ? 'bg-[#08090D] border-[#F87171]/60'
                          : 'bg-[#08090D] border-[#1C1F2A]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <span className="font-mono text-[11px] text-[#EC4899] truncate">
                          {node.agentId}
                        </span>
                        <span
                          className={`text-[11px] font-mono ${
                            node.status === 'completed'
                              ? 'text-[#34D399]'
                              : node.status === 'running'
                              ? 'text-[#FBBF24]'
                              : node.status === 'error'
                              ? 'text-[#F87171]'
                              : 'text-[#9298A8]'
                          }`}
                        >
                          {node.status === 'completed' ? (
                            <span className="inline-flex items-center gap-1">
                              <Check className="w-3 h-3" />
                              Done
                            </span>
                          ) : node.status === 'running' ? (
                            'Running'
                          ) : node.status === 'error' ? (
                            'Error'
                          ) : (
                            'Ready'
                          )}
                        </span>
                      </div>
                      <div className="font-display text-sm font-semibold text-white truncate">
                        {node.label}
                      </div>
                      <div className="text-xs text-[#9298A8] mt-0.5 truncate">{node.role}</div>
                    </div>

                    {index < nodes.length - 1 && (
                      <div className="flex flex-col items-center px-1">
                        <span className="text-[10px] font-mono text-[#9298A8] mb-1 whitespace-nowrap">
                          {outgoingEdge?.contract ?? 'JSON Handoff'}
                        </span>
                        <div className="flex items-center text-[#8B5CF6]">
                          <div className="w-10 h-[1.5px] bg-[#2C3144]" />
                          <ArrowRight className="w-4 h-4 -ml-1" />
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {pipelineOutputs.length > 0 && (
          <div className="bg-[#0F1118] border border-[#1C1F2A] rounded-[16px] p-5 space-y-3">
            <h3 className="font-display text-sm font-semibold text-white">
              Stage Execution Outputs
            </h3>
            <div className="space-y-2.5">
              {pipelineOutputs.map((item, idx) => (
                <div
                  key={`${item.nodeId}_${idx}`}
                  className="bg-[#08090D] border border-[#1C1F2A] rounded-[10px] p-3.5 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2 text-xs font-mono">
                    <span className="text-white">
                      Stage {idx + 1}: {item.label}{' '}
                      <span className="text-[#EC4899]">({item.agentId})</span>
                    </span>
                    <span
                      className={
                        item.status === 'ok' ? 'text-[#34D399]' : 'text-[#F87171]'
                      }
                    >
                      {item.status === 'ok' ? `${item.latencyMs}ms` : 'Failed'}
                    </span>
                  </div>
                  <pre className="text-xs font-mono text-[#D1D5DB] whitespace-pre-wrap break-words leading-relaxed">
                    {item.output}
                  </pre>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Section 2: Memory Cloud Dashboard */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <Database className="w-4 h-4 text-[#8B5CF6]" />
          <h2 className="font-display text-lg font-semibold text-white">Memory Cloud</h2>
        </div>

        {/* Usage Summary */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-[#0F1118] border border-[#1C1F2A] rounded-[14px] p-4">
            <div className="flex justify-between text-xs mb-2">
              <span className="text-[#9298A8]">Persistent Memory</span>
              <span className="font-mono text-white tabular-nums">{persistentKb} KB</span>
            </div>
            <div className="h-1.5 bg-[#1C1F2A] rounded-full overflow-hidden">
              <div
                className="h-full bg-[#EC4899] rounded-full transition-all"
                style={{ width: `${Math.round((persistentKb / totalKb) * 100)}%` }}
              />
            </div>
          </div>
          <div className="bg-[#0F1118] border border-[#1C1F2A] rounded-[14px] p-4">
            <div className="flex justify-between text-xs mb-2">
              <span className="text-[#9298A8]">Shared Pipeline Memory</span>
              <span className="font-mono text-white tabular-nums">{sharedKb} KB</span>
            </div>
            <div className="h-1.5 bg-[#1C1F2A] rounded-full overflow-hidden">
              <div
                className="h-full bg-[#34D399] rounded-full transition-all"
                style={{ width: `${Math.round((sharedKb / totalKb) * 100)}%` }}
              />
            </div>
          </div>
          <div className="bg-[#0F1118] border border-[#1C1F2A] rounded-[14px] p-4">
            <div className="flex justify-between text-xs mb-2">
              <span className="text-[#9298A8]">Team Knowledge Memory</span>
              <span className="font-mono text-white tabular-nums">{teamKb} KB</span>
            </div>
            <div className="h-1.5 bg-[#1C1F2A] rounded-full overflow-hidden">
              <div
                className="h-full bg-[#FBBF24] rounded-full transition-all"
                style={{ width: `${Math.round((teamKb / totalKb) * 100)}%` }}
              />
            </div>
          </div>
        </div>

        {/* Create Namespace + Records Table */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleCreateMemory}
            className="xl:col-span-4 bg-[#0F1118] border border-[#1C1F2A] rounded-[14px] p-5 space-y-3.5"
          >
            <h3 className="font-display text-sm font-semibold text-white">
              Register Memory Namespace
            </h3>
            {memoryError && (
              <div className="bg-[#08090D] border border-[#F87171]/40 rounded-[8px] px-3 py-2 text-xs text-[#F87171]">
                {memoryError}
              </div>
            )}
            <div>
              <label htmlFor="mem-ns" className="block text-xs text-[#9298A8] mb-1">
                Namespace ID
              </label>
              <input
                id="mem-ns"
                type="text"
                value={newNs}
                onChange={(e) => setNewNs(e.target.value)}
                placeholder="ns_customer_context"
                className="w-full px-3 py-2 text-xs font-mono bg-[#08090D] border border-[#1C1F2A] rounded-[8px] text-white"
              />
            </div>
            <div>
              <label htmlFor="mem-mode" className="block text-xs text-[#9298A8] mb-1">
                Isolation Mode
              </label>
              <select
                id="mem-mode"
                value={newMode}
                onChange={(e) =>
                  setNewMode(e.target.value as Exclude<MemoryMode, 'Stateless'>)
                }
                className="w-full px-3 py-2 text-xs bg-[#08090D] border border-[#1C1F2A] rounded-[8px] text-white"
              >
                <option value="Persistent">Persistent</option>
                <option value="Shared">Shared</option>
                <option value="Team">Team</option>
              </select>
            </div>
            <div>
              <label htmlFor="mem-key" className="block text-xs text-[#9298A8] mb-1">
                Primary Key
              </label>
              <input
                id="mem-key"
                type="text"
                value={newKey}
                onChange={(e) => setNewKey(e.target.value)}
                placeholder="pricing_index_v1"
                className="w-full px-3 py-2 text-xs font-mono bg-[#08090D] border border-[#1C1F2A] rounded-[8px] text-white"
              />
            </div>
            <div>
              <label htmlFor="mem-summary" className="block text-xs text-[#9298A8] mb-1">
                Summary
              </label>
              <input
                id="mem-summary"
                type="text"
                value={newSummary}
                onChange={(e) => setNewSummary(e.target.value)}
                placeholder="Vector embeddings for..."
                className="w-full px-3 py-2 text-xs bg-[#08090D] border border-[#1C1F2A] rounded-[8px] text-white"
              />
            </div>
            <button
              type="submit"
              disabled={creatingMem}
              className="w-full py-2 px-4 text-xs font-semibold bg-[#8B5CF6] hover:bg-[#7C3AED] disabled:opacity-60 text-white rounded-[8px] cursor-pointer"
            >
              {creatingMem ? 'Saving...' : 'Create Namespace'}
            </button>
          </form>

          <div className="xl:col-span-8 bg-[#0F1118] border border-[#1C1F2A] rounded-[14px] overflow-hidden">
            {memoryRecords.length === 0 ? (
              <div className="p-10 text-center text-xs text-[#9298A8]">
                No memory namespaces registered in {workspaceId}. Create a namespace to isolate
                persistent or shared agent context.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#1C1F2A] text-[11px] font-mono text-[#9298A8]">
                      <th className="py-3 px-4 font-medium">Namespace / Key</th>
                      <th className="py-3 px-3 font-medium">Mode</th>
                      <th className="py-3 px-3 font-medium text-right">Vectors</th>
                      <th className="py-3 px-3 font-medium text-right">Size</th>
                      <th className="py-3 px-3 font-medium">TTL</th>
                      <th className="py-3 px-4 font-medium text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1C1F2A] text-xs">
                    {memoryRecords.map((rec) => (
                      <tr key={rec.id} className="hover:bg-[#141722]/70">
                        <td className="py-3 px-4">
                          <div className="font-mono text-[#EC4899]">{rec.namespace}</div>
                          <div className="text-[11px] text-[#9298A8]">
                            {rec.key} · {rec.summary}
                          </div>
                        </td>
                        <td className="py-3 px-3 font-mono text-white">{rec.mode}</td>
                        <td className="py-3 px-3 text-right font-mono text-white tabular-nums">
                          {rec.vectorCount.toLocaleString()}
                        </td>
                        <td className="py-3 px-3 text-right font-mono text-[#9298A8] tabular-nums">
                          {rec.sizeKb} KB
                        </td>
                        <td className="py-3 px-3 font-mono text-[#9298A8]">{rec.ttl}</td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            disabled={deletingMemId === rec.id}
                            aria-label={`Delete memory namespace ${rec.namespace}`}
                            onClick={() => handleDeleteMemory(rec.id)}
                            className="p-1.5 text-[#9298A8] hover:text-[#F87171] disabled:opacity-40 rounded-[6px] cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
