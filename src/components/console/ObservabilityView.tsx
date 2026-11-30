import { useState } from 'react';
import { Activity, Search, X } from 'lucide-react';
import type { Agent, ExecutionLog, TimeframeKey } from '../../types/agentcloud';
import { computeObservabilitySummary, filterLogs } from '../../utils/agentLogic';

interface ObservabilityViewProps {
  logs: ExecutionLog[];
  agents: Agent[];
  inspectedLog: ExecutionLog | null;
  onInspectLog: (log: ExecutionLog | null) => void;
}

export function ObservabilityView({
  logs,
  agents,
  inspectedLog,
  onInspectLog,
}: ObservabilityViewProps) {
  const [statusFilter, setStatusFilter] = useState<'All' | '200' | '429' | 'Errors'>('All');
  const [agentFilter, setAgentFilter] = useState<string>('All');
  const [timeframe, setTimeframe] = useState<TimeframeKey>('24H');
  const [search, setSearch] = useState('');

  const baseFiltered = filterLogs(logs, {
    status: statusFilter === '200' ? 200 : statusFilter === '429' ? 429 : 'All',
    agentId: agentFilter,
    search,
  });

  const filtered =
    statusFilter === 'Errors'
      ? baseFiltered.filter((l) => l.statusCode >= 400)
      : baseFiltered;

  const summary = computeObservabilitySummary(filtered);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight text-white">
          Observability & Logs
        </h1>
        <p className="text-sm text-[#9298A8] mt-0.5">
          Filter persisted execution telemetry across status codes and inspect trace payloads.
        </p>
      </div>

      {/* Telemetry Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#0F1118] border border-[#1C1F2A] rounded-[12px] p-4">
          <div className="text-[11px] text-[#9298A8] mb-1">Traced Runs</div>
          <div className="font-mono text-xl font-semibold text-white tabular-nums">
            {summary.totalRuns.toLocaleString()}
          </div>
        </div>
        <div className="bg-[#0F1118] border border-[#1C1F2A] rounded-[12px] p-4">
          <div className="text-[11px] text-[#9298A8] mb-1">Success Rate</div>
          <div className="font-mono text-xl font-semibold text-[#34D399] tabular-nums">
            {summary.successRatePct}%
          </div>
        </div>
        <div className="bg-[#0F1118] border border-[#1C1F2A] rounded-[12px] p-4">
          <div className="text-[11px] text-[#9298A8] mb-1">Avg Latency</div>
          <div className="font-mono text-xl font-semibold text-white tabular-nums">
            {summary.avgLatencyMs}ms
          </div>
        </div>
        <div className="bg-[#0F1118] border border-[#1C1F2A] rounded-[12px] p-4">
          <div className="text-[11px] text-[#9298A8] mb-1">Settled Cost</div>
          <div className="font-mono text-xl font-semibold text-[#FBBF24] tabular-nums">
            ${summary.totalCostUsd.toFixed(4)}
          </div>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="bg-[#0F1118] border border-[#1C1F2A] rounded-[14px] p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="relative min-w-[220px] flex-1 max-w-sm">
            <Search className="w-4 h-4 text-[#9298A8] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter by ex_... or agent ID"
              aria-label="Filter execution logs"
              className="w-full pl-9 pr-3 py-2 text-xs font-mono bg-[#08090D] border border-[#1C1F2A] focus:border-[#EC4899] rounded-[8px] text-white placeholder:text-[#555C70] focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#08090D] border border-[#1C1F2A] rounded-[8px]">
            {(
              [
                { value: 'All', label: 'All' },
                { value: '200', label: '200 OK' },
                { value: '429', label: '429' },
                { value: 'Errors', label: '4xx / 5xx' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setStatusFilter(opt.value)}
                className={`px-2.5 py-1 text-xs font-mono rounded-[6px] transition-colors cursor-pointer ${
                  statusFilter === opt.value
                    ? 'bg-[#161926] text-white'
                    : 'text-[#9298A8] hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <select
            aria-label="Filter by agent ID"
            value={agentFilter}
            onChange={(e) => setAgentFilter(e.target.value)}
            className="px-3 py-2 text-xs font-mono bg-[#08090D] border border-[#1C1F2A] rounded-[8px] text-white focus:outline-none"
          >
            <option value="All">All Agents</option>
            {agents.map((a) => (
              <option key={a.id} value={a.id}>
                {a.id}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#08090D] border border-[#1C1F2A] rounded-[8px]">
          {(['1H', '24H', '7D'] as TimeframeKey[]).map((tf) => (
            <button
              key={tf}
              type="button"
              onClick={() => setTimeframe(tf)}
              className={`px-2.5 py-1 text-xs font-mono rounded-[6px] cursor-pointer ${
                timeframe === tf
                  ? 'bg-[#161926] text-white'
                  : 'text-[#9298A8] hover:text-white'
              }`}
            >
              {tf}
            </button>
          ))}
        </div>
      </div>

      {/* Detailed Execution Table */}
      <div className="bg-[#0F1118] border border-[#1C1F2A] rounded-[16px] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#1C1F2A] text-[11px] font-mono text-[#9298A8]">
                <th className="py-3 px-4 font-medium">Execution ID</th>
                <th className="py-3 px-4 font-medium">Agent</th>
                <th className="py-3 px-3 font-medium">Status</th>
                <th className="py-3 px-3 font-medium text-right">Latency</th>
                <th className="py-3 px-3 font-medium text-right">Tokens</th>
                <th className="py-3 px-3 font-medium text-right">Cost</th>
                <th className="py-3 px-3 font-medium">Region</th>
                <th className="py-3 px-4 font-medium text-right">Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1C1F2A] text-xs">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-[#9298A8]">
                    No execution records match the selected filters yet. Run an agent in the
                    Playground to record traces.
                  </td>
                </tr>
              ) : (
                filtered.map((log) => (
                  <tr
                    key={log.id}
                    onClick={() => onInspectLog(log)}
                    className="hover:bg-[#141722] transition-colors cursor-pointer"
                  >
                    <td className="py-3 px-4 font-mono text-[#EC4899]">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onInspectLog(log);
                        }}
                        className="hover:underline cursor-pointer"
                      >
                        {log.id}
                      </button>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-white">{log.agentName}</div>
                      <div className="font-mono text-[11px] text-[#9298A8]">{log.agentId}</div>
                    </td>
                    <td className="py-3 px-3 font-mono">
                      <span
                        className={
                          log.statusCode === 200
                            ? 'text-[#34D399]'
                            : log.statusCode === 429
                            ? 'text-[#FBBF24]'
                            : 'text-[#F87171]'
                        }
                      >
                        {log.statusCode === 200 ? '200 OK' : `HTTP ${log.statusCode}`}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-white tabular-nums">
                      {log.latencyMs}ms
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-[#9298A8] tabular-nums">
                      {(log.tokensIn + log.tokensOut).toLocaleString()}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-white tabular-nums">
                      ${log.costUsd.toFixed(4)}
                    </td>
                    <td className="py-3 px-3 font-mono text-[#9298A8]">{log.region}</td>
                    <td className="py-3 px-4 text-right font-mono text-[#9298A8] tabular-nums">
                      {log.timestamp}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Trace Inspector Slide-Over Drawer */}
      {inspectedLog && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label={`Trace Inspector ${inspectedLog.id}`}
        >
          <div className="w-full max-w-xl bg-[#0F1118] border-l border-[#1C1F2A] h-full p-6 overflow-y-auto space-y-6">
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#1C1F2A]">
              <div>
                <div className="flex items-center gap-2 text-xs font-mono mb-1">
                  <Activity className="w-3.5 h-3.5 text-[#EC4899]" />
                  <span
                    className={
                      inspectedLog.statusCode === 200
                        ? 'text-[#34D399]'
                        : inspectedLog.statusCode === 429
                        ? 'text-[#FBBF24]'
                        : 'text-[#F87171]'
                    }
                  >
                    HTTP {inspectedLog.statusCode}
                  </span>
                  <span className="text-[#9298A8]">·</span>
                  <span className="text-[#9298A8]">{inspectedLog.region}</span>
                </div>
                <h2 className="font-mono text-lg font-semibold text-white">{inspectedLog.id}</h2>
                <p className="text-xs text-[#9298A8] mt-0.5">
                  {inspectedLog.agentName} ({inspectedLog.agentId}) · caller {inspectedLog.caller}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onInspectLog(null)}
                aria-label="Close trace inspector"
                className="p-1.5 rounded-lg text-[#9298A8] hover:text-white hover:bg-[#161924] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Step Timeline Waterfall */}
            <div>
              <h3 className="text-xs font-mono text-[#9298A8] mb-3">Execution Span Timeline</h3>
              <div className="space-y-2.5">
                {inspectedLog.traceSteps.map((step, idx) => {
                  const pct = Math.max(
                    8,
                    Math.min(
                      100,
                      Math.round((step.durationMs / Math.max(inspectedLog.latencyMs, 1)) * 100)
                    )
                  );
                  return (
                    <div
                      key={step.id}
                      className="bg-[#08090D] border border-[#1C1F2A] rounded-[10px] p-3.5 text-xs"
                    >
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="font-medium text-white">
                          {idx + 1}. {step.label}
                        </span>
                        <span className="font-mono text-[#9298A8] tabular-nums">
                          {step.durationMs}ms
                        </span>
                      </div>
                      <div className="w-full h-1.5 bg-[#141722] rounded-full overflow-hidden mb-2">
                        <div
                          className={`h-full rounded-full ${
                            step.status === 'ok'
                              ? 'bg-[#34D399]'
                              : step.status === 'warn'
                              ? 'bg-[#FBBF24]'
                              : 'bg-[#F87171]'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <div className="font-mono text-[11px] text-[#9298A8]">
                        {step.service} · {step.detail}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* JSON Payloads */}
            <div className="space-y-4">
              <div>
                <h3 className="text-xs font-mono text-[#9298A8] mb-2">Request Payload</h3>
                <pre className="bg-[#08090D] border border-[#1C1F2A] rounded-[10px] p-3.5 text-xs font-mono text-[#D1D5DB] whitespace-pre-wrap break-words">
                  {JSON.stringify(inspectedLog.requestPayload, null, 2)}
                </pre>
              </div>
              <div>
                <h3 className="text-xs font-mono text-[#9298A8] mb-2">Response Payload</h3>
                <pre className="bg-[#08090D] border border-[#1C1F2A] rounded-[10px] p-3.5 text-xs font-mono text-[#D1D5DB] whitespace-pre-wrap break-words">
                  {JSON.stringify(inspectedLog.responsePayload, null, 2)}
                </pre>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
