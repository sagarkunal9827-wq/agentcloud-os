import { useState } from 'react';
import {
  Copy,
  Eye,
  Play,
  Plus,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import type { Agent, AgentStatus, AgentVisibility } from '../../types/agentcloud';
import { appConfig } from '../../services/config';
import { filterAgents, slugifyAgentId } from '../../utils/agentLogic';

interface RegistryViewProps {
  agents: Agent[];
  selectedAgentId?: string | null;
  onSelectAgentId: (id: string | null) => void;
  onRunAgent: (agentId: string) => void;
  onCloneAgent: (cloned: Agent) => Promise<void>;
  onOpenDeploy: () => void;
}

export function RegistryView({
  agents,
  selectedAgentId,
  onSelectAgentId,
  onRunAgent,
  onCloneAgent,
  onOpenDeploy,
}: RegistryViewProps) {
  const [search, setSearch] = useState('');
  const [visibility, setVisibility] = useState<'All' | AgentVisibility>('All');
  const [status, setStatus] = useState<'All' | AgentStatus>('All');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [cloning, setCloning] = useState(false);
  const [cloneError, setCloneError] = useState<string | null>(null);

  const filtered = filterAgents(agents, { search, visibility, status });
  const inspectedAgent = agents.find((a) => a.id === selectedAgentId) ?? null;

  const handleCopyEndpoint = (agentId: string) => {
    const endpoint = `${appConfig.runtimeEndpoint}/agents/${agentId}/run`;
    navigator.clipboard?.writeText(endpoint).catch(() => {});
    setCopiedId(agentId);
    window.setTimeout(() => setCopiedId(null), 1600);
  };

  const handleClone = async (agent: Agent) => {
    const suffix = String(agents.length + 1).padStart(2, '0');
    const newId = slugifyAgentId(`${agent.id}_clone`, suffix);
    const cloned: Agent = {
      ...agent,
      id: newId,
      name: `${agent.name} (Clone)`,
      visibility: 'Private',
      executions24h: 0,
      avgLatencyMs: 0,
      updatedAt: new Date().toISOString(),
    };
    setCloning(true);
    setCloneError(null);
    try {
      await onCloneAgent(cloned);
      onSelectAgentId(cloned.id);
    } catch (err: unknown) {
      setCloneError(err instanceof Error ? err.message : 'Failed to clone agent.');
    } finally {
      setCloning(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-white">
            Agent Registry
          </h1>
          <p className="text-sm text-[#9298A8] mt-0.5">
            Discover, inspect, clone, and invoke deployed agents across your workspace.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenDeploy}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#8B5CF6] hover:bg-[#7C3AED] text-white rounded-[9px] transition-colors w-fit cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          Deploy New Agent
        </button>
      </div>

      {/* Filter Toolbar */}
      <div className="bg-[#0F1118] border border-[#1C1F2A] rounded-[14px] p-4 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#9298A8] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by agent ID (klyra_...), name, or model..."
            aria-label="Search agents"
            className="w-full pl-10 pr-4 py-2 text-sm bg-[#08090D] border border-[#1C1F2A] focus:border-[#EC4899] rounded-[9px] text-white placeholder:text-[#555C70] focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1 p-1 bg-[#08090D] border border-[#1C1F2A] rounded-[9px]">
            {(['All', 'Public', 'Team', 'Private'] as const).map((vis) => (
              <button
                key={vis}
                type="button"
                onClick={() => setVisibility(vis)}
                className={`px-2.5 py-1 text-xs rounded-[6px] transition-colors cursor-pointer ${
                  visibility === vis
                    ? 'bg-[#161926] text-white'
                    : 'text-[#9298A8] hover:text-white'
                }`}
              >
                {vis}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#08090D] border border-[#1C1F2A] rounded-[9px]">
            {(['All', 'Active', 'Degraded'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatus(st)}
                className={`px-2.5 py-1 text-xs rounded-[6px] transition-colors cursor-pointer ${
                  status === st
                    ? 'bg-[#161926] text-white'
                    : 'text-[#9298A8] hover:text-white'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Agents Directory Grid */}
      {agents.length === 0 ? (
        <div className="bg-[#0F1118] border border-[#1C1F2A] rounded-[16px] p-12 text-center">
          <p className="text-sm text-white font-medium mb-1">
            No agents deployed in this workspace yet
          </p>
          <p className="text-xs text-[#9298A8] mb-5">
            Create and deploy your first agent in Deploy Studio to register an invocation endpoint.
          </p>
          <button
            type="button"
            onClick={onOpenDeploy}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#8B5CF6] hover:bg-[#7C3AED] text-white rounded-[8px] cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Deploy First Agent
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-[#0F1118] border border-[#1C1F2A] rounded-[16px] p-12 text-center">
          <p className="text-sm text-white font-medium mb-1">No agents matched your filters</p>
          <p className="text-xs text-[#9298A8] mb-5">
            Clear your search query or deploy a new agent to this workspace.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setVisibility('All');
              setStatus('All');
            }}
            className="px-4 py-2 text-xs font-medium bg-[#141724] hover:bg-[#1B1F30] text-white border border-[#272C3D] rounded-[8px] cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((agent) => (
            <div
              key={agent.id}
              className="bg-[#0F1118] border border-[#1C1F2A] hover:border-[#2C3144] rounded-[14px] p-5 flex flex-col justify-between transition-colors"
            >
              <div>
                <div className="flex items-start justify-between gap-3 mb-2">
                  <div className="min-w-0">
                    <h3 className="font-display text-base font-semibold text-white truncate">
                      {agent.name}
                    </h3>
                    <p className="font-mono text-xs text-[#EC4899] truncate">{agent.id}</p>
                  </div>
                  <span
                    className={`font-mono text-[11px] shrink-0 ${
                      agent.status === 'Active'
                        ? 'text-[#34D399]'
                        : agent.status === 'Degraded'
                        ? 'text-[#FBBF24]'
                        : 'text-[#9298A8]'
                    }`}
                  >
                    {agent.status}
                  </span>
                </div>

                <p className="text-xs text-[#9298A8] leading-relaxed mb-4 line-clamp-2">
                  {agent.description}
                </p>

                <div className="grid grid-cols-2 gap-2.5 text-xs font-mono bg-[#08090D] border border-[#1C1F2A] rounded-[10px] p-3 mb-4">
                  <div>
                    <div className="text-[11px] text-[#9298A8]">Trust Score</div>
                    <div className="text-[#34D399] font-semibold tabular-nums">
                      {agent.trustScore}/100
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[#9298A8]">Runtime</div>
                    <div className="text-white tabular-nums">{agent.runtimeVersion}</div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[#9298A8]">Exec Price</div>
                    <div className="text-white tabular-nums">
                      ${agent.executionPriceUsd.toFixed(3)}/call
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[#9298A8]">Memory</div>
                    <div className="text-white">{agent.memoryMode}</div>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-3 border-t border-[#1C1F2A]">
                <span className="text-[11px] font-mono text-[#9298A8]">
                  {agent.visibility} · {agent.avgLatencyMs}ms
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onSelectAgentId(agent.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs text-[#9298A8] hover:text-white bg-[#08090D] border border-[#1C1F2A] rounded-[7px] cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    Inspect
                  </button>
                  <button
                    type="button"
                    onClick={() => onRunAgent(agent.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium bg-[#8B5CF6] hover:bg-[#7C3AED] text-white rounded-[7px] cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5" />
                    Run
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Agent Inspector Slide-Over Drawer */}
      {inspectedAgent && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label={`Inspect ${inspectedAgent.name}`}
        >
          <div className="w-full max-w-lg bg-[#0F1118] border-l border-[#1C1F2A] h-full p-6 overflow-y-auto flex flex-col justify-between">
            <div className="space-y-6">
              <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#1C1F2A]">
                <div>
                  <div className="flex items-center gap-2 text-xs font-mono text-[#34D399] mb-1">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Trust Score {inspectedAgent.trustScore}/100</span>
                    <span aria-hidden="true">·</span>
                    <span>{inspectedAgent.runtimeVersion}</span>
                  </div>
                  <h2 className="font-display text-xl font-semibold text-white">
                    {inspectedAgent.name}
                  </h2>
                  <p className="font-mono text-xs text-[#EC4899] mt-0.5">{inspectedAgent.id}</p>
                </div>
                <button
                  type="button"
                  onClick={() => onSelectAgentId(null)}
                  aria-label="Close inspector"
                  className="p-1.5 rounded-lg text-[#9298A8] hover:text-white hover:bg-[#161924] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div>
                <h3 className="text-xs font-mono text-[#9298A8] mb-2">HTTPS Invocation Endpoint</h3>
                <div className="flex items-center justify-between gap-2 bg-[#08090D] border border-[#1C1F2A] rounded-[9px] px-3 py-2.5">
                  <code className="text-xs font-mono text-white truncate">
                    POST {appConfig.runtimeEndpoint}/agents/{inspectedAgent.id}/run
                  </code>
                  <button
                    type="button"
                    onClick={() => handleCopyEndpoint(inspectedAgent.id)}
                    className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-mono bg-[#141722] text-white rounded hover:bg-[#1D2233] shrink-0 cursor-pointer"
                  >
                    <Copy className="w-3 h-3" />
                    {copiedId === inspectedAgent.id ? 'Copied' : 'Copy'}
                  </button>
                </div>
              </div>

              <div>
                <h3 className="text-xs font-mono text-[#9298A8] mb-2">System Instructions</h3>
                <div className="bg-[#08090D] border border-[#1C1F2A] rounded-[10px] p-3.5 text-xs font-mono text-[#D1D5DB] leading-relaxed">
                  {inspectedAgent.systemInstructions}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="bg-[#08090D] border border-[#1C1F2A] rounded-[10px] p-3">
                  <div className="text-[#9298A8] mb-1">Base Model</div>
                  <div className="font-mono text-white">{inspectedAgent.model}</div>
                </div>
                <div className="bg-[#08090D] border border-[#1C1F2A] rounded-[10px] p-3">
                  <div className="text-[#9298A8] mb-1">Memory Cloud</div>
                  <div className="font-mono text-white">{inspectedAgent.memoryMode}</div>
                </div>
                <div className="bg-[#08090D] border border-[#1C1F2A] rounded-[10px] p-3">
                  <div className="text-[#9298A8] mb-1">24h Executions</div>
                  <div className="font-mono text-white tabular-nums">
                    {inspectedAgent.executions24h.toLocaleString()}
                  </div>
                </div>
                <div className="bg-[#08090D] border border-[#1C1F2A] rounded-[10px] p-3">
                  <div className="text-[#9298A8] mb-1">Success Rate</div>
                  <div className="font-mono text-[#34D399] tabular-nums">
                    {inspectedAgent.successRate}%
                  </div>
                </div>
              </div>

              <div>
                <h3 className="text-xs font-mono text-[#9298A8] mb-2">Permitted Tools</h3>
                <div className="flex flex-wrap gap-2">
                  {inspectedAgent.tools.length === 0 ? (
                    <span className="text-xs text-[#9298A8]">No external tools enabled</span>
                  ) : (
                    inspectedAgent.tools.map((tool) => (
                      <span
                        key={tool}
                        className="px-2.5 py-1 text-xs font-mono bg-[#08090D] border border-[#1C1F2A] rounded-[6px] text-white"
                      >
                        {tool}
                      </span>
                    ))
                  )}
                </div>
              </div>
            </div>

            <div className="pt-6 mt-6 border-t border-[#1C1F2A] space-y-3">
              {cloneError && (
                <div className="bg-[#08090D] border border-[#F87171]/40 rounded-[8px] px-3 py-2 text-xs text-[#F87171]">
                  {cloneError}
                </div>
              )}
              <div className="flex items-center justify-between gap-3">
                <button
                  type="button"
                  disabled={cloning}
                  onClick={() => handleClone(inspectedAgent)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#141722] hover:bg-[#1B1F30] disabled:opacity-60 text-white border border-[#272C3D] rounded-[8px] cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  {cloning ? 'Cloning...' : 'Clone Agent'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const id = inspectedAgent.id;
                    onSelectAgentId(null);
                    onRunAgent(id);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#8B5CF6] hover:bg-[#7C3AED] text-white rounded-[8px] cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5" />
                  Test in Playground
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
