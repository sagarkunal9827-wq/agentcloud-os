import { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Play,
  RotateCcw,
  Sliders,
} from 'lucide-react';
import type {
  Agent,
  ExecutionLog,
  ThinkingLevelOption,
  WorkspaceId,
} from '../../types/agentcloud';
import { executeAgentRun } from '../../services/executionService';

interface PlaygroundViewProps {
  workspaceId: WorkspaceId;
  agents: Agent[];
  initialAgentId?: string | null;
  onRecordExecution: (log: ExecutionLog) => Promise<void>;
  onOpenDeploy: () => void;
}

export function PlaygroundView({
  workspaceId,
  agents,
  initialAgentId,
  onRecordExecution,
  onOpenDeploy,
}: PlaygroundViewProps) {
  const defaultAgentId =
    (initialAgentId && agents.some((a) => a.id === initialAgentId) ? initialAgentId : null) ??
    agents[0]?.id ??
    '';

  const [selectedAgentId, setSelectedAgentId] = useState(defaultAgentId);
  const [inputMode, setInputMode] = useState<'text' | 'json'>('text');
  const [promptInput, setPromptInput] = useState(
    'Summarize key bottlenecks in multi-agent orchestration pipelines and recommend latency guardrails.'
  );
  const [paramsOpen, setParamsOpen] = useState(false);
  const [thinkingLevel, setThinkingLevel] = useState<ThinkingLevelOption>('LOW');
  const [maxTokens, setMaxTokens] = useState(1024);
  const [timeoutMs, setTimeoutMs] = useState(15000);

  const [running, setRunning] = useState(false);
  const [streamedOutput, setStreamedOutput] = useState('');
  const [latestLog, setLatestLog] = useState<ExecutionLog | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [rightTab, setRightTab] = useState<'output' | 'trace' | 'raw'>('output');

  useEffect(() => {
    if (!selectedAgentId && agents[0]) {
      setSelectedAgentId(agents[0].id);
    }
  }, [agents, selectedAgentId]);

  const activeAgent = agents.find((a) => a.id === selectedAgentId) ?? agents[0];

  const handleRun = async () => {
    if (!activeAgent) return;
    if (!promptInput.trim()) {
      setErrorMsg('Enter an input prompt or JSON payload before running.');
      return;
    }

    setRunning(true);
    setErrorMsg(null);
    setStreamedOutput('');
    setLatestLog(null);
    setRightTab('output');

    const result = await executeAgentRun({
      agent: activeAgent,
      input: promptInput,
      inputFormat: inputMode,
      thinkingLevel,
      maxTokens,
      timeoutMs,
      onTokenChunk: (chunk) => {
        setStreamedOutput((prev) => prev + chunk);
      },
    });

    setLatestLog(result.log);
    if (result.error) {
      setErrorMsg(`HTTP ${result.log.statusCode}: ${result.error}`);
    }

    try {
      await onRecordExecution(result.log);
    } catch (persistErr: unknown) {
      setErrorMsg(
        persistErr instanceof Error
          ? persistErr.message
          : 'Execution ran, but saving log to backend failed.'
      );
    } finally {
      setRunning(false);
    }
  };

  if (agents.length === 0) {
    return (
      <div className="bg-[#0F1118] border border-[#1C1F2A] rounded-[16px] p-12 text-center">
        <h1 className="font-display text-xl font-semibold text-white mb-2">
          No Agents Deployed in {workspaceId}
        </h1>
        <p className="text-sm text-[#9298A8] max-w-md mx-auto mb-6">
          Deploy an agent in the Deploy Studio first so you can invoke it from the Playground over{' '}
          <code className="text-white">/api/agents/run</code>.
        </p>
        <button
          type="button"
          onClick={onOpenDeploy}
          className="px-4 py-2 text-xs font-semibold bg-[#8B5CF6] hover:bg-[#7C3AED] text-white rounded-[9px] cursor-pointer"
        >
          Deploy Your First Agent
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-white">
            Agent Playground
          </h1>
          <p className="text-sm text-[#9298A8] mt-0.5">
            Execute real requests against <code className="text-white">/api/agents/run</code>,
            measure true round-trip latency, and record traces.
          </p>
        </div>

        <div className="px-3 py-1.5 text-xs font-mono bg-[#0F1118] border border-[#1C1F2A] rounded-[9px] text-[#EC4899] w-fit">
          Live Runtime (/api/agents/run)
        </div>
      </div>

      {/* Split Pane */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left Input & Controls Pane */}
        <div className="lg:col-span-5 bg-[#0F1118] border border-[#1C1F2A] rounded-[16px] p-5 flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <div>
              <label htmlFor="pg-agent" className="block text-xs text-[#9298A8] mb-1.5">
                Target Agent
              </label>
              <select
                id="pg-agent"
                value={selectedAgentId}
                onChange={(e) => setSelectedAgentId(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-[#08090D] border border-[#1C1F2A] focus:border-[#EC4899] rounded-[9px] text-white focus:outline-none"
              >
                {agents.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} ({a.id})
                  </option>
                ))}
              </select>
            </div>

            {activeAgent && (
              <div className="bg-[#08090D] border border-[#1C1F2A] rounded-[10px] p-3 text-xs font-mono flex flex-wrap items-center justify-between gap-2 text-[#9298A8]">
                <span>{activeAgent.model}</span>
                <span>{activeAgent.memoryMode}</span>
                <span className="text-[#34D399]">
                  ${activeAgent.executionPriceUsd.toFixed(3)}/call
                </span>
              </div>
            )}

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="pg-input" className="text-xs text-[#9298A8]">
                  Invocation Payload
                </label>
                <div className="flex items-center gap-1 p-0.5 bg-[#08090D] border border-[#1C1F2A] rounded-[7px]">
                  <button
                    type="button"
                    onClick={() => {
                      setInputMode('text');
                      if (promptInput.trim().startsWith('{')) {
                        setPromptInput(
                          'Summarize key bottlenecks in multi-agent orchestration pipelines and recommend latency guardrails.'
                        );
                      }
                    }}
                    className={`px-2 py-0.5 text-[11px] font-mono rounded-[5px] cursor-pointer ${
                      inputMode === 'text'
                        ? 'bg-[#161926] text-white'
                        : 'text-[#9298A8] hover:text-white'
                    }`}
                  >
                    Text
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setInputMode('json');
                      if (!promptInput.trim().startsWith('{')) {
                        setPromptInput(
                          JSON.stringify(
                            {
                              task: 'analyze_utilization',
                              cluster: 'us-east-h100',
                              timeframe: 'Q3',
                            },
                            null,
                            2
                          )
                        );
                      }
                    }}
                    className={`px-2 py-0.5 text-[11px] font-mono rounded-[5px] cursor-pointer ${
                      inputMode === 'json'
                        ? 'bg-[#161926] text-white'
                        : 'text-[#9298A8] hover:text-white'
                    }`}
                  >
                    JSON
                  </button>
                </div>
              </div>

              <textarea
                id="pg-input"
                rows={7}
                value={promptInput}
                onChange={(e) => setPromptInput(e.target.value)}
                className="w-full px-3.5 py-3 text-xs font-mono bg-[#08090D] border border-[#1C1F2A] focus:border-[#EC4899] rounded-[10px] text-white leading-relaxed focus:outline-none"
              />
            </div>

            {/* Collapsible Runtime Parameters */}
            <div className="border border-[#1C1F2A] rounded-[10px] bg-[#08090D]">
              <button
                type="button"
                onClick={() => setParamsOpen((prev) => !prev)}
                aria-expanded={paramsOpen}
                className="w-full px-3.5 py-2.5 flex items-center justify-between text-xs text-[#9298A8] hover:text-white cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  <Sliders className="w-3.5 h-3.5 text-[#FBBF24]" />
                  Runtime Parameters
                </span>
                {paramsOpen ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </button>

              {paramsOpen && (
                <div className="px-3.5 pb-3.5 pt-2 border-t border-[#1C1F2A] space-y-3 text-xs">
                  <div>
                    <div className="flex justify-between mb-1.5">
                      <span className="text-[#9298A8]">Thinking Level</span>
                      <span className="font-mono text-[#EC4899]">{thinkingLevel}</span>
                    </div>
                    <div className="grid grid-cols-4 gap-1.5">
                      {(['MINIMAL', 'LOW', 'MEDIUM', 'HIGH'] as ThinkingLevelOption[]).map(
                        (lvl) => (
                          <button
                            key={lvl}
                            type="button"
                            onClick={() => setThinkingLevel(lvl)}
                            className={`py-1.5 text-[11px] font-mono rounded-[7px] border transition-colors cursor-pointer ${
                              thinkingLevel === lvl
                                ? 'bg-[#161926] border-[#EC4899] text-white'
                                : 'bg-[#0F1118] border-[#1C1F2A] text-[#9298A8] hover:text-white'
                            }`}
                          >
                            {lvl}
                          </button>
                        )
                      )}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="pg-max-tokens" className="block text-[#9298A8] mb-1">
                        Max Tokens
                      </label>
                      <input
                        id="pg-max-tokens"
                        type="number"
                        value={maxTokens}
                        onChange={(e) => setMaxTokens(Number(e.target.value))}
                        className="w-full px-2.5 py-1.5 font-mono bg-[#0F1118] border border-[#1C1F2A] rounded-[7px] text-white"
                      />
                    </div>
                    <div>
                      <label htmlFor="pg-timeout" className="block text-[#9298A8] mb-1">
                        Timeout (ms)
                      </label>
                      <input
                        id="pg-timeout"
                        type="number"
                        value={timeoutMs}
                        onChange={(e) => setTimeoutMs(Number(e.target.value))}
                        className="w-full px-2.5 py-1.5 font-mono bg-[#0F1118] border border-[#1C1F2A] rounded-[7px] text-white"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={handleRun}
            disabled={running || !activeAgent}
            className="w-full py-2.5 px-4 text-sm font-semibold bg-[#8B5CF6] hover:bg-[#7C3AED] disabled:opacity-60 text-white rounded-[10px] transition-colors flex items-center justify-center gap-2 cursor-pointer"
          >
            {running ? (
              <>
                <RotateCcw className="w-4 h-4 animate-spin" />
                Executing...
              </>
            ) : (
              <>
                <Play className="w-4 h-4" />
                Run Agent
              </>
            )}
          </button>
        </div>

        {/* Right Output, Trace & Cost Pane */}
        <div className="lg:col-span-7 bg-[#0F1118] border border-[#1C1F2A] rounded-[16px] p-5 flex flex-col justify-between min-h-[460px]">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-4 border-b border-[#1C1F2A]">
              <div className="flex items-center gap-1 p-1 bg-[#08090D] border border-[#1C1F2A] rounded-[8px]">
                {(
                  [
                    { id: 'output', label: 'Response Output' },
                    { id: 'trace', label: 'Execution Trace' },
                    { id: 'raw', label: 'Raw JSON' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setRightTab(tab.id)}
                    className={`px-3 py-1 text-xs rounded-[6px] transition-colors cursor-pointer ${
                      rightTab === tab.id
                        ? 'bg-[#161926] text-white'
                        : 'text-[#9298A8] hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {latestLog && (
                <div
                  className={`flex items-center gap-2 text-xs font-mono ${
                    latestLog.statusCode === 200 ? 'text-[#34D399]' : 'text-[#F87171]'
                  }`}
                >
                  {latestLog.statusCode === 200 ? (
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  ) : (
                    <AlertCircle className="w-3.5 h-3.5" />
                  )}
                  <span>HTTP {latestLog.statusCode}</span>
                  <span>·</span>
                  <span>{latestLog.id}</span>
                  <span>·</span>
                  <span className="tabular-nums">{latestLog.latencyMs}ms</span>
                </div>
              )}
            </div>

            {errorMsg && (
              <div className="mb-4 bg-[#08090D] border border-[#F87171]/40 rounded-[10px] p-3.5 flex items-start gap-2.5 text-xs text-[#F87171]">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold mb-0.5">Execution Error (logged to Observability)</div>
                  <div>{errorMsg}</div>
                </div>
              </div>
            )}

            {rightTab === 'output' && (
              <div className="bg-[#08090D] border border-[#1C1F2A] rounded-[12px] p-4 min-h-[290px] font-mono text-xs text-[#E5E7EB] whitespace-pre-wrap leading-relaxed">
                {streamedOutput ? (
                  streamedOutput
                ) : (
                  <span className="text-[#555C70]">
                    Click "Run Agent" to send a real invocation request and inspect latency,
                    tokens, and response payloads.
                  </span>
                )}
              </div>
            )}

            {rightTab === 'trace' && (
              <div className="space-y-2.5">
                {latestLog ? (
                  latestLog.traceSteps.map((step, i) => (
                    <div
                      key={step.id}
                      className="bg-[#08090D] border border-[#1C1F2A] rounded-[10px] p-3.5 flex items-center justify-between gap-3 text-xs"
                    >
                      <div>
                        <div className="font-medium text-white">
                          {i + 1}. {step.label}
                        </div>
                        <div className="font-mono text-[11px] text-[#9298A8] mt-0.5">
                          {step.service} · {step.detail}
                        </div>
                      </div>
                      <span
                        className={`font-mono tabular-nums shrink-0 ${
                          step.status === 'ok'
                            ? 'text-[#34D399]'
                            : step.status === 'warn'
                            ? 'text-[#FBBF24]'
                            : 'text-[#F87171]'
                        }`}
                      >
                        {step.durationMs}ms
                      </span>
                    </div>
                  ))
                ) : (
                  <div className="py-16 text-center text-xs text-[#9298A8]">
                    Run an execution to populate step-by-step trace spans.
                  </div>
                )}
              </div>
            )}

            {rightTab === 'raw' && (
              <pre className="bg-[#08090D] border border-[#1C1F2A] rounded-[12px] p-4 min-h-[290px] text-xs font-mono text-[#D1D5DB] whitespace-pre-wrap break-words">
                {latestLog
                  ? JSON.stringify(latestLog, null, 2)
                  : '// Run an execution to inspect raw HTTP and trace JSON'}
              </pre>
            )}
          </div>

          {/* Token & Cost Breakdown Footer */}
          <div className="mt-5 pt-4 border-t border-[#1C1F2A] grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono tabular-nums">
            <div>
              <span className="text-[#9298A8] block text-[11px]">Input Tokens</span>
              <span className="text-white">{latestLog ? latestLog.tokensIn : '—'}</span>
            </div>
            <div>
              <span className="text-[#9298A8] block text-[11px]">Output Tokens</span>
              <span className="text-white">{latestLog ? latestLog.tokensOut : '—'}</span>
            </div>
            <div>
              <span className="text-[#9298A8] block text-[11px]">Measured Latency</span>
              <span className="text-white">{latestLog ? `${latestLog.latencyMs}ms` : '—'}</span>
            </div>
            <div>
              <span className="text-[#9298A8] block text-[11px]">Settled Cost</span>
              <span className="text-[#34D399]">
                {latestLog ? `$${latestLog.costUsd.toFixed(4)}` : '—'}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
