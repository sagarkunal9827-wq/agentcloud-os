import { useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Copy, Rocket } from 'lucide-react';
import type {
  Agent,
  AgentVisibility,
  DeployDraft,
  MemoryMode,
  WorkspaceId,
} from '../../types/agentcloud';
import { AVAILABLE_MODELS, AVAILABLE_TOOLS } from '../../data/catalog';
import { appConfig } from '../../services/config';
import { slugifyAgentId, validateDeployStep } from '../../utils/agentLogic';

interface DeployStudioViewProps {
  workspaceId: WorkspaceId;
  authorName: string;
  concurrencyLimit?: number;
  onDeployAgent: (agent: Agent) => Promise<void>;
}

const STEPS = [
  { num: 1, title: 'Identity' },
  { num: 2, title: 'System Instructions' },
  { num: 3, title: 'Model & Tools' },
  { num: 4, title: 'Memory & Pricing' },
  { num: 5, title: 'Review & Deploy' },
];

export function DeployStudioView({
  workspaceId,
  authorName,
  concurrencyLimit = 120,
  onDeployAgent,
}: DeployStudioViewProps) {
  const [step, setStep] = useState(1);
  const [copiedCurl, setCopiedCurl] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [deploying, setDeploying] = useState(false);
  const [deployError, setDeployError] = useState<string | null>(null);
  const [draft, setDraft] = useState<DeployDraft>({
    name: '',
    agentId: 'klyra_custom_agent_01',
    description: '',
    visibility: 'Team',
    systemInstructions:
      'You are a structured enterprise agent deployed on Klyra. Return concise, deterministic outputs with verifiable reasoning.',
    model: appConfig.defaultModel,
    tools: ['web_search', 'vector_memory'],
    memoryMode: 'Persistent',
    executionPriceUsd: 0.01,
  });

  const handleNameChange = (value: string) => {
    setDraft((prev) => ({
      ...prev,
      name: value,
      agentId: slugifyAgentId(value || 'custom_agent'),
    }));
  };

  const toggleTool = (toolId: string) => {
    setDraft((prev) => ({
      ...prev,
      tools: prev.tools.includes(toolId)
        ? prev.tools.filter((t) => t !== toolId)
        : [...prev.tools, toolId],
    }));
  };

  const handleNext = () => {
    const check = validateDeployStep(step, draft);
    if (!check.valid) {
      setErrors(check.errors);
      return;
    }
    setErrors({});
    setStep((s) => Math.min(5, s + 1));
  };

  const handleDeploy = async () => {
    for (let s = 1; s <= 4; s += 1) {
      const check = validateDeployStep(s, draft);
      if (!check.valid) {
        setErrors(check.errors);
        setStep(s);
        return;
      }
    }

    const newAgent: Agent = {
      id: draft.agentId.trim(),
      workspaceId,
      name: draft.name.trim(),
      description: draft.description.trim(),
      visibility: draft.visibility,
      status: 'Active',
      trustScore: 95,
      runtimeVersion: 'v2.4.1',
      model: draft.model,
      systemInstructions: draft.systemInstructions.trim(),
      tools: draft.tools,
      memoryMode: draft.memoryMode,
      executionPriceUsd: Number(draft.executionPriceUsd),
      avgLatencyMs: 0,
      executions24h: 0,
      successRate: 100,
      author: authorName,
      updatedAt: new Date().toISOString(),
    };

    setDeploying(true);
    setDeployError(null);
    try {
      await onDeployAgent(newAgent);
    } catch (err: unknown) {
      setDeployError(err instanceof Error ? err.message : 'Failed to deploy agent.');
    } finally {
      setDeploying(false);
    }
  };

  const endpointUrl = `${appConfig.runtimeEndpoint}/agents/${draft.agentId || 'klyra_custom_agent_01'}/run`;
  const curlSnippet = `curl -X POST ${endpointUrl} \\
  -H "Authorization: Bearer klyra_live_..." \\
  -H "Content-Type: application/json" \\
  -d '{
    "input": "Execute task payload",
    "memory_mode": "${draft.memoryMode.toLowerCase()}"
  }'`;

  const handleCopySnippet = () => {
    navigator.clipboard?.writeText(curlSnippet).catch(() => {});
    setCopiedCurl(true);
    window.setTimeout(() => setCopiedCurl(false), 1600);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight text-white">
          Deploy Agent Studio
        </h1>
        <p className="text-sm text-[#9298A8] mt-0.5">
          Configure an autonomous runtime unit, memory namespace, and metered HTTPS endpoint.
        </p>
      </div>

      {/* 5-Step Progress Bar */}
      <div className="bg-[#0F1118] border border-[#1C1F2A] rounded-[14px] p-3 flex flex-wrap items-center gap-2">
        {STEPS.map((s) => {
          const active = step === s.num;
          const completed = step > s.num;
          return (
            <button
              key={s.num}
              type="button"
              onClick={() => {
                if (s.num < step) {
                  setErrors({});
                  setStep(s.num);
                }
              }}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-[8px] text-xs transition-colors cursor-pointer ${
                active
                  ? 'bg-[#161926] text-white border border-[#EC4899]'
                  : completed
                  ? 'bg-[#08090D] text-[#34D399] border border-[#1C1F2A]'
                  : 'text-[#9298A8] border border-transparent'
              }`}
            >
              <span className="font-mono">
                {completed ? <Check className="w-3.5 h-3.5" /> : `0${s.num}`}
              </span>
              <span className="whitespace-nowrap">{s.title}</span>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Wizard Card */}
        <div className="lg:col-span-7 bg-[#0F1118] border border-[#1C1F2A] rounded-[16px] p-6">
          {step === 1 && (
            <div className="space-y-4">
              <h2 className="font-display text-lg font-semibold text-white">01. Agent Identity</h2>
              <div>
                <label htmlFor="deploy-name" className="block text-xs text-[#9298A8] mb-1.5">
                  Display Name
                </label>
                <input
                  id="deploy-name"
                  type="text"
                  value={draft.name}
                  onChange={(e) => handleNameChange(e.target.value)}
                  placeholder="e.g. Contract Compliance Reviewer"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#08090D] border border-[#1C1F2A] focus:border-[#EC4899] rounded-[9px] text-white placeholder:text-[#555C70] focus:outline-none"
                />
                {errors.name && <p className="text-xs text-[#F87171] mt-1">{errors.name}</p>}
              </div>

              <div>
                <label htmlFor="deploy-id" className="block text-xs text-[#9298A8] mb-1.5">
                  Canonical Agent ID
                </label>
                <input
                  id="deploy-id"
                  type="text"
                  value={draft.agentId}
                  onChange={(e) => setDraft({ ...draft, agentId: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-sm font-mono bg-[#08090D] border border-[#1C1F2A] focus:border-[#EC4899] rounded-[9px] text-[#EC4899] focus:outline-none"
                />
                {errors.agentId && <p className="text-xs text-[#F87171] mt-1">{errors.agentId}</p>}
              </div>

              <div>
                <label htmlFor="deploy-desc" className="block text-xs text-[#9298A8] mb-1.5">
                  Operational Description
                </label>
                <textarea
                  id="deploy-desc"
                  rows={3}
                  value={draft.description}
                  onChange={(e) => setDraft({ ...draft, description: e.target.value })}
                  placeholder="Describe what inputs this agent processes and what contract it returns."
                  className="w-full px-3.5 py-2.5 text-sm bg-[#08090D] border border-[#1C1F2A] focus:border-[#EC4899] rounded-[9px] text-white placeholder:text-[#555C70] focus:outline-none"
                />
                {errors.description && (
                  <p className="text-xs text-[#F87171] mt-1">{errors.description}</p>
                )}
              </div>

              <div>
                <span className="block text-xs text-[#9298A8] mb-2">Registry Visibility</span>
                <div className="grid grid-cols-3 gap-2.5">
                  {(['Public', 'Team', 'Private'] as AgentVisibility[]).map((vis) => (
                    <button
                      key={vis}
                      type="button"
                      onClick={() => setDraft({ ...draft, visibility: vis })}
                      className={`py-2 px-3 text-xs font-medium rounded-[9px] border transition-colors cursor-pointer ${
                        draft.visibility === vis
                          ? 'bg-[#161926] border-[#EC4899] text-white'
                          : 'bg-[#08090D] border-[#1C1F2A] text-[#9298A8] hover:text-white'
                      }`}
                    >
                      {vis}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-semibold text-white">
                  02. System Instructions
                </h2>
                <button
                  type="button"
                  onClick={() =>
                    setDraft({
                      ...draft,
                      systemInstructions:
                        'You are an autonomous verification agent. Validate incoming JSON payloads against compliance rules, highlight anomalies with severity tags, and output structured markdown.',
                    })
                  }
                  className="text-xs text-[#EC4899] hover:underline cursor-pointer"
                >
                  Load Compliance Template
                </button>
              </div>
              <div>
                <label htmlFor="deploy-prompt" className="block text-xs text-[#9298A8] mb-1.5">
                  Core Runtime Prompt & Guardrails
                </label>
                <textarea
                  id="deploy-prompt"
                  rows={8}
                  value={draft.systemInstructions}
                  onChange={(e) => setDraft({ ...draft, systemInstructions: e.target.value })}
                  className="w-full px-3.5 py-3 text-xs font-mono bg-[#08090D] border border-[#1C1F2A] focus:border-[#EC4899] rounded-[10px] text-white leading-relaxed focus:outline-none"
                />
                {errors.systemInstructions && (
                  <p className="text-xs text-[#F87171] mt-1">{errors.systemInstructions}</p>
                )}
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-5">
              <h2 className="font-display text-lg font-semibold text-white">
                03. Model & Tool Permissions
              </h2>
              <div>
                <label htmlFor="deploy-model" className="block text-xs text-[#9298A8] mb-1.5">
                  Inference Model
                </label>
                <select
                  id="deploy-model"
                  value={draft.model}
                  onChange={(e) => setDraft({ ...draft, model: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#08090D] border border-[#1C1F2A] focus:border-[#EC4899] rounded-[9px] text-white focus:outline-none"
                >
                  {AVAILABLE_MODELS.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label} ({m.costHint})
                    </option>
                  ))}
                </select>
                {errors.model && <p className="text-xs text-[#F87171] mt-1">{errors.model}</p>}
              </div>

              <div>
                <span className="block text-xs text-[#9298A8] mb-2">
                  Authorized Runtime Tools ({draft.tools.length} selected)
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {AVAILABLE_TOOLS.map((tool) => {
                    const enabled = draft.tools.includes(tool.id);
                    return (
                      <button
                        key={tool.id}
                        type="button"
                        onClick={() => toggleTool(tool.id)}
                        className={`text-left p-3 rounded-[10px] border transition-colors cursor-pointer ${
                          enabled
                            ? 'bg-[#141726] border-[#8B5CF6]'
                            : 'bg-[#08090D] border-[#1C1F2A] hover:border-[#2C3144]'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-xs font-medium text-white">{tool.label}</span>
                          <span
                            className={`text-[10px] font-mono ${
                              enabled ? 'text-[#34D399]' : 'text-[#9298A8]'
                            }`}
                          >
                            {enabled ? 'Enabled' : 'Off'}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#9298A8]">{tool.desc}</p>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-5">
              <h2 className="font-display text-lg font-semibold text-white">
                04. Memory Mode & Execution Pricing
              </h2>

              <div>
                <span className="block text-xs text-[#9298A8] mb-2">Memory Cloud Mode</span>
                <div className="grid grid-cols-2 gap-3">
                  {(
                    [
                      { mode: 'Stateless', desc: 'Zero retention across invocations' },
                      { mode: 'Persistent', desc: 'Agent-scoped vector store with TTL' },
                      { mode: 'Shared', desc: 'Ephemeral pipeline handoff state' },
                      { mode: 'Team', desc: 'Workspace-wide shared knowledge base' },
                    ] as Array<{ mode: MemoryMode; desc: string }>
                  ).map((item) => (
                    <button
                      key={item.mode}
                      type="button"
                      onClick={() => setDraft({ ...draft, memoryMode: item.mode })}
                      className={`text-left p-3.5 rounded-[10px] border transition-colors cursor-pointer ${
                        draft.memoryMode === item.mode
                          ? 'bg-[#141726] border-[#8B5CF6]'
                          : 'bg-[#08090D] border-[#1C1F2A] hover:border-[#2C3144]'
                      }`}
                    >
                      <div className="text-xs font-semibold text-white mb-0.5">{item.mode}</div>
                      <div className="text-[11px] text-[#9298A8]">{item.desc}</div>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label htmlFor="deploy-price" className="block text-xs text-[#9298A8] mb-1.5">
                  Per-Execution Price (USD)
                </label>
                <input
                  id="deploy-price"
                  type="number"
                  step="0.001"
                  min="0"
                  value={draft.executionPriceUsd}
                  onChange={(e) =>
                    setDraft({ ...draft, executionPriceUsd: Number(e.target.value) })
                  }
                  className="w-full px-3.5 py-2.5 text-sm font-mono bg-[#08090D] border border-[#1C1F2A] focus:border-[#EC4899] rounded-[9px] text-white focus:outline-none"
                />
                {errors.executionPriceUsd && (
                  <p className="text-xs text-[#F87171] mt-1">{errors.executionPriceUsd}</p>
                )}
                <p className="text-[11px] text-[#9298A8] mt-1.5">
                  Charged to callers on HTTP 200 completions. Creator net payout (85%):{' '}
                  <span className="font-mono text-[#34D399]">
                    ${(Math.max(0, Number(draft.executionPriceUsd) || 0) * 0.85).toFixed(4)} / call
                  </span>
                </p>
              </div>
            </div>
          )}

          {step === 5 && (
            <div className="space-y-5">
              <h2 className="font-display text-lg font-semibold text-white">
                05. Review & Deploy Manifest
              </h2>
              <div className="bg-[#08090D] border border-[#1C1F2A] rounded-[12px] p-4 space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-[#9298A8]">Agent Name</span>
                  <span className="text-white font-medium">{draft.name}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#9298A8]">Canonical ID</span>
                  <span className="font-mono text-[#EC4899]">{draft.agentId}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#9298A8]">Visibility</span>
                  <span className="font-mono text-white">{draft.visibility}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#9298A8]">Model</span>
                  <span className="font-mono text-white">{draft.model}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#9298A8]">Memory Cloud</span>
                  <span className="font-mono text-white">{draft.memoryMode}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#9298A8]">Execution Price</span>
                  <span className="font-mono text-[#34D399]">
                    ${Number(draft.executionPriceUsd).toFixed(3)} / call
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#9298A8]">Tools Enabled</span>
                  <span className="font-mono text-white">{draft.tools.join(', ') || 'None'}</span>
                </div>
              </div>
            </div>
          )}

          {deployError && (
            <div className="mt-4 bg-[#08090D] border border-[#F87171]/40 rounded-[10px] p-3 text-xs text-[#F87171]">
              {deployError}
            </div>
          )}

          {/* Wizard Footer Controls */}
          <div className="pt-6 mt-6 border-t border-[#1C1F2A] flex items-center justify-between">
            <button
              type="button"
              onClick={() => {
                setErrors({});
                setDeployError(null);
                setStep((s) => Math.max(1, s - 1));
              }}
              disabled={step === 1 || deploying}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#141722] hover:bg-[#1B1F30] disabled:opacity-40 text-white border border-[#272C3D] rounded-[8px] cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              Back
            </button>

            {step < 5 ? (
              <button
                type="button"
                onClick={handleNext}
                className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-semibold bg-[#8B5CF6] hover:bg-[#7C3AED] text-white rounded-[8px] cursor-pointer"
              >
                Continue
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleDeploy}
                disabled={deploying}
                className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-semibold bg-[#34D399] hover:bg-[#2BC48C] disabled:opacity-60 text-[#08090D] rounded-[8px] cursor-pointer"
              >
                <Rocket className="w-3.5 h-3.5" />
                {deploying ? 'Deploying...' : `Deploy Agent to ${workspaceId}`}
              </button>
            )}
          </div>
        </div>

        {/* Sticky Live API Endpoint Preview Card */}
        <div className="lg:col-span-5 lg:sticky lg:top-20 bg-[#0F1118] border border-[#1C1F2A] rounded-[16px] p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-sm font-semibold text-white">
              Live API Endpoint Preview
            </h3>
            <span className="text-[11px] font-mono text-[#34D399]">HTTPS · TLS 1.3</span>
          </div>

          <div className="bg-[#08090D] border border-[#1C1F2A] rounded-[10px] p-3">
            <div className="text-[11px] font-mono text-[#9298A8] mb-1">Endpoint URL</div>
            <div className="font-mono text-xs text-[#EC4899] break-all">
              POST {endpointUrl}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[11px] font-mono text-[#9298A8]">cURL Invocation</span>
              <button
                type="button"
                onClick={handleCopySnippet}
                className="inline-flex items-center gap-1 text-[11px] font-mono text-[#FBBF24] hover:underline cursor-pointer"
              >
                <Copy className="w-3 h-3" />
                {copiedCurl ? 'Copied' : 'Copy'}
              </button>
            </div>
            <pre className="bg-[#08090D] border border-[#1C1F2A] rounded-[10px] p-3.5 text-[11px] font-mono text-[#D1D5DB] whitespace-pre-wrap break-all leading-relaxed">
              {curlSnippet}
            </pre>
          </div>

          <div className="pt-3 border-t border-[#1C1F2A] grid grid-cols-2 gap-3 text-xs font-mono">
            <div>
              <span className="text-[#9298A8] block text-[11px]">Workspace</span>
              <span className="text-white">{workspaceId}</span>
            </div>
            <div>
              <span className="text-[#9298A8] block text-[11px]">Rate Limit</span>
              <span className="text-white">{concurrencyLimit} req/min</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
