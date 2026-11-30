import { useState } from 'react';
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Bot,
  CheckCircle2,
  ChevronDown,
  Coins,
  Cpu,
  Crown,
  Database,
  FileText,
  MoreVertical,
  Play,
  Rocket,
  Settings,
  Sparkles,
  Terminal,
  Zap,
} from 'lucide-react';
import type {
  Agent,
  ConsoleRoute,
  ExecutionLog,
  TimeframeKey,
} from '../../types/agentcloud';
import {
  buildSparklineFromValues,
  buildTrafficSeriesFromLogs,
  computeDashboardKpis,
} from '../../utils/agentLogic';
import { ServerStack3D } from '../KlyraVisuals';

interface DashboardViewProps {
  userName: string;
  agents: Agent[];
  logs: ExecutionLog[];
  onRunAgent: (agentId: string) => void;
  onInspectAgent: (agentId: string) => void;
  onInspectLog: (log: ExecutionLog) => void;
  onOpenDeploy: () => void;
  onNavigate?: (route: ConsoleRoute) => void;
}

function MiniSparkline({
  id,
  stroke,
  fillTop,
  points,
}: {
  id: string;
  stroke: string;
  fillTop: string;
  points: number[];
}) {
  const w = 96;
  const h = 42;
  const max = Math.max(...points, 1);
  const min = Math.min(...points, 0);
  const span = Math.max(max - min, 1);

  const coords = points.map((v, i) => {
    const x = (i / Math.max(points.length - 1, 1)) * w;
    const y = h - 4 - ((v - min) / span) * (h - 10);
    return [x, y] as const;
  });

  const lineD = coords
    .map(([x, y], i) => (i === 0 ? `M ${x} ${y}` : `L ${x.toFixed(1)} ${y.toFixed(1)}`))
    .join(' ');
  const areaD = `${lineD} L ${w} ${h} L 0 ${h} Z`;

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-20 sm:w-24 h-10 shrink-0 overflow-visible" aria-hidden="true">
      <defs>
        <linearGradient id={`spark-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={fillTop} stopOpacity="0.45" />
          <stop offset="100%" stopColor={fillTop} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={areaD} fill={`url(#spark-${id})`} />
      <path d={lineD} fill="none" stroke={stroke} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function buildSmoothPath(coords: ReadonlyArray<readonly [number, number]>): string {
  if (coords.length === 0) return '';
  if (coords.length === 1) return `M ${coords[0][0]} ${coords[0][1]}`;
  let d = `M ${coords[0][0].toFixed(1)} ${coords[0][1].toFixed(1)}`;
  for (let i = 0; i < coords.length - 1; i++) {
    const [x0, y0] = coords[i];
    const [x1, y1] = coords[i + 1];
    const cx = ((x0 + x1) / 2).toFixed(1);
    d += ` C ${cx} ${y0.toFixed(1)}, ${cx} ${y1.toFixed(1)}, ${x1.toFixed(1)} ${y1.toFixed(1)}`;
  }
  return d;
}

export function DashboardView({
  userName,
  agents,
  logs,
  onRunAgent,
  onInspectAgent,
  onInspectLog,
  onOpenDeploy,
  onNavigate,
}: DashboardViewProps) {
  const [timeframe, setTimeframe] = useState<TimeframeKey>('24H');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const kpis = computeDashboardKpis(agents, logs);
  const series = buildTrafficSeriesFromLogs(logs, timeframe);
  const maxExec = Math.max(...series.map((s) => s.executions), 1);

  const displayFirstName = userName.trim() || 'Developer';
  const totalRequestsFormatted =
    kpis.totalExecutions24h >= 1_000_000
      ? `${(kpis.totalExecutions24h / 1_000_000).toFixed(1)}M`
      : kpis.totalExecutions24h >= 1_000
      ? `${(kpis.totalExecutions24h / 1_000).toFixed(1)}K`
      : kpis.totalExecutions24h.toLocaleString();

  // Chart dimensions for Agent Performance smooth area chart
  const chartW = 520;
  const chartH = 210;
  const padL = 42;
  const padR = 16;
  const padT = 26;
  const padB = 28;
  const plotW = chartW - padL - padR;
  const plotH = chartH - padT - padB;

  const chartCoords = series.map((pt, idx) => {
    const x = padL + (idx / Math.max(series.length - 1, 1)) * plotW;
    const y = padT + plotH - (pt.executions / maxExec) * plotH;
    return [x, y] as const;
  });

  const smoothLine = buildSmoothPath(chartCoords);
  const smoothArea =
    chartCoords.length > 0
      ? `${smoothLine} L ${chartCoords[chartCoords.length - 1][0].toFixed(1)} ${padT + plotH} L ${chartCoords[0][0].toFixed(1)} ${padT + plotH} Z`
      : '';

  const defaultHighlightIdx = Math.max(series.length - 1, 0);
  const activeIdx = hoveredIdx !== null ? hoveredIdx : defaultHighlightIdx;
  const activePoint = series[activeIdx];
  const activeCoord = chartCoords[activeIdx];

  const activeDeployCount = kpis.activeAgents;
  const totalDeploySlots = kpis.totalAgents;
  const deployPct =
    totalDeploySlots > 0 ? Math.round((activeDeployCount / totalDeploySlots) * 100) : 0;
  const ringRadius = 52;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - deployPct / 100);

  const topAgents = agents.slice(0, 4);
  const recentLogs = logs.slice(0, 3);
  const primaryAgentId = agents[0]?.id;

  const okLogsCount = logs.filter((l) => l.statusCode >= 200 && l.statusCode < 300).length;
  const successRatePct =
    logs.length > 0 ? `${((okLogsCount / logs.length) * 100).toFixed(0)}% OK` : 'No runs';

  const requestSparkline = series.slice(-8).map((b) => b.executions);
  const latencySparkline = buildSparklineFromValues(
    logs.map((l) => l.latencyMs),
    8
  );
  const spendSparkline = buildSparklineFromValues(
    logs.map((l) => Math.round(l.costUsd * 10000)),
    8
  );
  const agentCountsSparkline = buildSparklineFromValues(
    agents.map((a) => Math.max(1, a.executions24h)),
    8
  );

  const kpiCards = [
    {
      id: 'agents',
      label: 'Total Agents',
      value: String(agents.length).padStart(2, '0'),
      meta: `${agents.filter((a) => a.visibility === 'Public').length} public`,
      icon: Bot,
      iconColor: 'text-[#A78BFA]',
      iconBg: 'bg-[#211842] border-[#38276B]',
      stroke: '#60A5FA',
      fill: '#60A5FA',
      points: agentCountsSparkline,
    },
    {
      id: 'deployments',
      label: 'Active Nodes',
      value: String(kpis.activeAgents).padStart(2, '0'),
      meta: `${deployPct}% healthy`,
      icon: Rocket,
      iconColor: 'text-[#38BDF8]',
      iconBg: 'bg-[#12223C] border-[#1F3A66]',
      stroke: '#38BDF8',
      fill: '#38BDF8',
      points: latencySparkline,
    },
    {
      id: 'requests',
      label: 'Logged Runs',
      value: totalRequestsFormatted,
      meta: successRatePct,
      icon: Zap,
      iconColor: 'text-[#FBBF24]',
      iconBg: 'bg-[#2B2012] border-[#523A1A]',
      stroke: '#FBBF24',
      fill: '#FBBF24',
      points: requestSparkline,
    },
    {
      id: 'spend',
      label: 'Settled Spend',
      value: `$${kpis.computeSpendUsd.toFixed(4)}`,
      meta: kpis.avgLatencyMs > 0 ? `${kpis.avgLatencyMs}ms avg` : '0ms avg',
      icon: Coins,
      iconColor: 'text-[#EC4899]',
      iconBg: 'bg-[#2E142B] border-[#5B2150]',
      stroke: '#EC4899',
      fill: '#EC4899',
      points: spendSparkline,
    },
  ];

  const agentRowStyles = [
    { iconBg: 'bg-gradient-to-br from-[#6D28D9] to-[#4C1D95]', stroke: '#34D399', fill: '#34D399' },
    { iconBg: 'bg-gradient-to-br from-[#2563EB] to-[#1D4ED8]', stroke: '#FBBF24', fill: '#FBBF24' },
    { iconBg: 'bg-gradient-to-br from-[#EC4899] to-[#9D174D]', stroke: '#38BDF8', fill: '#38BDF8' },
    { iconBg: 'bg-[#1D1833] border border-[#342B59]', stroke: '#94A3B8', fill: '#94A3B8' },
  ];

  return (
    <div className="space-y-5">
      {/* Hero Welcome Banner */}
      <section className="relative overflow-hidden rounded-[20px] p-[1px] bg-gradient-to-r from-[#5B35A6]/60 via-[#2D1F54]/60 to-[#EC4899]/40">
        <div className="relative rounded-[19px] bg-gradient-to-r from-[#120D24] via-[#191136] to-[#110C22] px-5 sm:px-7 py-5 sm:py-6 flex flex-col lg:flex-row items-center justify-between gap-6">
          <div
            className="pointer-events-none absolute -top-24 left-1/3 w-96 h-64 rounded-full bg-[#8B5CF6]/20 blur-[90px]"
            aria-hidden="true"
          />

          <div className="relative z-10 max-w-xl w-full">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#1E163B] border border-[#3B2B6E] text-xs font-medium text-[#DED8F5] mb-3">
              <Rocket className="w-3.5 h-3.5 text-[#EC4899]" />
              <span>AI Agent Infrastructure</span>
            </div>

            <h1 className="font-display text-2xl sm:text-3xl lg:text-[34px] font-bold tracking-tight leading-tight text-white">
              Welcome back,{' '}
              <span className="bg-gradient-to-r from-[#EC4899] via-[#F472B6] to-[#FBBF24] bg-clip-text text-transparent">
                {displayFirstName}!
              </span>
            </h1>

            <p className="text-sm text-[#B8B2CC] mt-2">
              Deploy, orchestrate and scale your AI agents with Klyra.
            </p>

            <div className="flex flex-wrap items-center gap-3 mt-5">
              <button
                type="button"
                onClick={onOpenDeploy}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-semibold rounded-full bg-gradient-to-r from-[#EC4899] via-[#F43F5E] to-[#FBBF24] hover:brightness-110 text-[#080710] shadow-[0_8px_24px_rgba(236,72,153,0.35)] transition-all cursor-pointer"
              >
                <span>Create New Agent</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => {
                  if (primaryAgentId) {
                    onRunAgent(primaryAgentId);
                  } else {
                    onNavigate?.('playground');
                  }
                }}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-medium rounded-full bg-[#151029]/90 hover:bg-[#1E173B] border border-[#35295E] hover:border-[#8B5CF6] text-white transition-colors cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 text-[#C4B5FD]" />
                <span>Open Playground</span>
              </button>
            </div>
          </div>

          <div className="relative z-10 flex items-center gap-4 shrink-0">
            <ServerStack3D className="w-44 h-36 sm:w-56 sm:h-44" />

            <div className="hidden xl:flex flex-col justify-between w-52 bg-[#141028]/90 border border-[#32265B] rounded-[14px] p-4 shadow-xl">
              <div className="w-8 h-8 rounded-[9px] bg-[#211842] border border-[#3B2B6E] flex items-center justify-center mb-2.5">
                <BarChart3 className="w-4 h-4 text-[#A78BFA]" />
              </div>
              <div className="font-display text-sm font-semibold text-white">
                Build. Deploy. Scale.
              </div>
              <p className="text-[11px] text-[#9E99B5] mt-1 leading-relaxed">
                Your AI infrastructure, made simple.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 4 KPI Cards Row */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4" aria-label="Workspace telemetry summary">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.id}
              className="bg-[#100D1E] border border-[#241C40] hover:border-[#3A2B66] rounded-[16px] p-4 flex items-center justify-between gap-3 transition-colors"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2.5 mb-2.5">
                  <div
                    className={`w-9 h-9 rounded-[10px] border flex items-center justify-center shrink-0 ${card.iconBg}`}
                  >
                    <Icon className={`w-4 h-4 ${card.iconColor}`} />
                  </div>
                  <span className="text-xs font-medium text-[#B8B2CC] truncate">{card.label}</span>
                </div>
                <div className="flex items-baseline gap-2">
                  <span className="font-display text-2xl font-bold text-white tabular-nums">
                    {card.value}
                  </span>
                  <span className="text-[11px] font-mono font-medium text-[#34D399] tabular-nums">
                    {card.meta}
                  </span>
                </div>
              </div>

              <MiniSparkline
                id={card.id}
                stroke={card.stroke}
                fillTop={card.fill}
                points={card.points}
              />
            </div>
          );
        })}
      </section>

      {/* Middle 3-Column Bento Grid */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Agent Performance Area Chart (derived from real persisted logs) */}
        <div className="lg:col-span-5 bg-[#100D1E] border border-[#241C40] rounded-[16px] p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-[#A78BFA]" />
              <h2 className="font-display text-sm sm:text-base font-semibold text-white">
                Agent Performance
              </h2>
            </div>

            <div className="relative">
              <select
                aria-label="Select performance timeframe"
                value={timeframe}
                onChange={(e) => setTimeframe(e.target.value as TimeframeKey)}
                className="appearance-none bg-[#17122B] hover:bg-[#1E1738] border border-[#2F254E] rounded-[9px] pl-3 pr-8 py-1.5 text-xs font-medium text-[#DED8F5] focus:outline-none focus:border-[#8B5CF6] cursor-pointer"
              >
                <option value="1H">Last 1 Hour</option>
                <option value="24H">Last 24 Hours</option>
                <option value="7D">Last 7 Days</option>
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-[#9E99B5] pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2" />
            </div>
          </div>

          <div className="relative">
            {activePoint && activeCoord && (
              <div className="inline-flex items-center gap-2 bg-[#1D1638] border border-[#45317D] rounded-[9px] px-3 py-1.5 mb-2 shadow-lg text-xs">
                <span className="font-semibold text-white tabular-nums">
                  {activePoint.executions.toLocaleString()} Requests
                </span>
                <span className="font-mono text-[11px] text-[#34D399] tabular-nums">
                  {activePoint.latencyMs}ms avg
                </span>
                <span className="font-mono text-[10px] text-[#9E99B5]">
                  ({activePoint.label})
                </span>
              </div>
            )}

            <svg
              viewBox={`0 0 ${chartW} ${chartH}`}
              className="w-full h-52 overflow-visible"
              role="img"
              aria-label="Agent performance requests chart"
            >
              <defs>
                <linearGradient id="perfStroke" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#EC4899" />
                  <stop offset="55%" stopColor="#A855F7" />
                  <stop offset="100%" stopColor="#F472B6" />
                </linearGradient>
                <linearGradient id="perfFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#EC4899" stopOpacity="0.34" />
                  <stop offset="65%" stopColor="#8B5CF6" stopOpacity="0.12" />
                  <stop offset="100%" stopColor="#8B5CF6" stopOpacity="0" />
                </linearGradient>
              </defs>

              {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
                const y = padT + plotH - frac * plotH;
                const val = Math.round(maxExec * frac);
                const formatted =
                  val >= 1000 ? `${(val / 1000).toFixed(val % 1000 === 0 ? 0 : 1)}k` : String(val);
                return (
                  <g key={frac}>
                    <line
                      x1={padL}
                      x2={chartW - padR}
                      y1={y}
                      y2={y}
                      stroke="#221A3B"
                      strokeDasharray={frac === 0 ? undefined : '3 3'}
                    />
                    <text
                      x={padL - 8}
                      y={y + 3}
                      textAnchor="end"
                      fill="#8E89A6"
                      fontSize="10"
                      fontFamily="IBM Plex Mono, monospace"
                    >
                      {formatted}
                    </text>
                  </g>
                );
              })}

              {smoothArea && <path d={smoothArea} fill="url(#perfFill)" />}
              {smoothLine && (
                <path
                  d={smoothLine}
                  fill="none"
                  stroke="url(#perfStroke)"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                />
              )}

              {activeCoord && (
                <line
                  x1={activeCoord[0]}
                  x2={activeCoord[0]}
                  y1={activeCoord[1]}
                  y2={padT + plotH}
                  stroke="#EC4899"
                  strokeOpacity="0.4"
                  strokeDasharray="3 3"
                />
              )}

              {series.map((pt, idx) => {
                const [cx, cy] = chartCoords[idx];
                const isSelected = idx === activeIdx;
                const showLabel =
                  series.length <= 7 || idx % 2 === 0 || idx === series.length - 1;
                return (
                  <g
                    key={`${pt.label}-${idx}`}
                    onMouseEnter={() => setHoveredIdx(idx)}
                    onMouseLeave={() => setHoveredIdx(null)}
                    className="cursor-pointer"
                  >
                    <rect
                      x={cx - plotW / (series.length * 2)}
                      y={padT}
                      width={plotW / series.length}
                      height={plotH}
                      fill="transparent"
                    />
                    {isSelected && (
                      <>
                        <circle cx={cx} cy={cy} r="9" fill="#EC4899" fillOpacity="0.24" />
                        <circle
                          cx={cx}
                          cy={cy}
                          r="4.5"
                          fill="#FFFFFF"
                          stroke="#EC4899"
                          strokeWidth="2.5"
                        />
                      </>
                    )}
                    {showLabel && (
                      <text
                        x={cx}
                        y={chartH - 6}
                        textAnchor="middle"
                        fill="#8E89A6"
                        fontSize="10"
                        fontFamily="IBM Plex Mono, monospace"
                      >
                        {pt.label}
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>

            {logs.length === 0 && (
              <p className="text-[11px] text-[#9E99B5] mt-1">
                No execution traces logged yet. Invoke an agent in Playground to stream live
                telemetry.
              </p>
            )}
          </div>
        </div>

        {/* Your Agents List */}
        <div className="lg:col-span-4 bg-[#100D1E] border border-[#241C40] rounded-[16px] p-5 flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <Cpu className="w-4 h-4 text-[#A78BFA]" />
              <h2 className="font-display text-sm sm:text-base font-semibold text-white">
                Your Agents
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate?.('registry')}
              className="text-xs font-medium text-[#C4B5FD] hover:text-white inline-flex items-center gap-1 cursor-pointer"
            >
              <span>View All</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {topAgents.length === 0 ? (
            <div className="py-10 text-center">
              <p className="text-xs text-[#9E99B5] mb-3">
                No agents deployed in this workspace yet.
              </p>
              <button
                type="button"
                onClick={onOpenDeploy}
                className="px-4 py-2 text-xs font-semibold bg-[#7C3AED] hover:bg-[#6D28D9] text-white rounded-full cursor-pointer"
              >
                Deploy First Agent
              </button>
            </div>
          ) : (
            <div className="divide-y divide-[#201838]">
              {topAgents.map((agent, idx) => {
                const style = agentRowStyles[idx % agentRowStyles.length];
                const isRunning = agent.status === 'Active';
                const isDegraded = agent.status === 'Degraded';
                const agentLogs = logs.filter((l) => l.agentId === agent.id);
                const agentSpark = buildSparklineFromValues(
                  agentLogs.map((l) => l.latencyMs),
                  7
                );
                return (
                  <div
                    key={agent.id}
                    className="py-3 first:pt-1 last:pb-1 flex items-center justify-between gap-2.5 group"
                  >
                    <button
                      type="button"
                      onClick={() => onRunAgent(agent.id)}
                      className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
                    >
                      <div
                        className={`w-9 h-9 rounded-[10px] flex items-center justify-center shrink-0 text-white ${style.iconBg}`}
                      >
                        <Bot className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs sm:text-sm font-medium text-white group-hover:text-[#F472B6] transition-colors truncate">
                          {agent.name}
                        </div>
                        <div className="flex items-center gap-1.5 text-[11px] font-mono mt-0.5 truncate">
                          <span
                            className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                              isRunning
                                ? 'bg-[#34D399]'
                                : isDegraded
                                ? 'bg-[#FBBF24]'
                                : 'bg-[#64748B]'
                            }`}
                          />
                          <span
                            className={
                              isRunning
                                ? 'text-[#34D399]'
                                : isDegraded
                                ? 'text-[#FBBF24]'
                                : 'text-[#9E99B5]'
                            }
                          >
                            {isRunning
                              ? `Active · ${agent.executions24h} runs`
                              : isDegraded
                              ? `Degraded · ${agent.avgLatencyMs}ms`
                              : 'Stopped'}
                          </span>
                        </div>
                      </div>
                    </button>

                    <div className="flex items-center gap-2 shrink-0">
                      <MiniSparkline
                        id={`agent-${agent.id}`}
                        stroke={style.stroke}
                        fillTop={style.fill}
                        points={agentSpark}
                      />
                      <button
                        type="button"
                        onClick={() => onInspectAgent(agent.id)}
                        aria-label={`Inspect ${agent.name}`}
                        className="p-1 text-[#8E89A6] hover:text-white rounded-md hover:bg-[#1B1533] cursor-pointer"
                      >
                        <MoreVertical className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Stack: Deployment Status + Recent Activity */}
        <div className="lg:col-span-3 flex flex-col gap-5">
          <div className="bg-[#100D1E] border border-[#241C40] rounded-[16px] p-5 flex flex-col items-center justify-between">
            <div className="w-full flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-[#A78BFA]" />
                <h2 className="font-display text-sm font-semibold text-white">Deployment Status</h2>
              </div>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-[#34D399]">
                <span className="w-1.5 h-1.5 rounded-full bg-[#34D399]" />
                Live
              </span>
            </div>

            <div className="relative w-32 h-32 flex items-center justify-center my-1">
              <svg viewBox="0 0 128 128" className="w-full h-full -rotate-90" aria-hidden="true">
                <defs>
                  <linearGradient id="deployRingGrad" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#34D399" />
                    <stop offset="100%" stopColor="#38BDF8" />
                  </linearGradient>
                </defs>
                <circle
                  cx="64"
                  cy="64"
                  r={ringRadius}
                  fill="none"
                  stroke="#1E1838"
                  strokeWidth="8"
                />
                <circle
                  cx="64"
                  cy="64"
                  r={ringRadius}
                  fill="none"
                  stroke="url(#deployRingGrad)"
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringOffset}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-3">
                <Rocket className="w-4 h-4 text-[#34D399] mb-1" />
                <span className="font-display text-lg font-bold text-white leading-none tabular-nums">
                  {activeDeployCount}/{totalDeploySlots}
                </span>
                <span className="text-[9px] text-[#9E99B5] mt-1 leading-tight">
                  Active Nodes
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onNavigate?.('registry')}
              className="w-full mt-3 py-2 px-3 text-xs font-medium bg-[#18132E] hover:bg-[#221B42] border border-[#32265B] text-white rounded-[10px] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <span>View Deployments</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="bg-[#100D1E] border border-[#241C40] rounded-[16px] p-5 flex-1 flex flex-col">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-[#EC4899]" />
                <h2 className="font-display text-sm font-semibold text-white">Recent Activity</h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate?.('observability')}
                className="text-xs font-medium text-[#C4B5FD] hover:text-white inline-flex items-center gap-1 cursor-pointer"
              >
                <span>View All</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>

            {recentLogs.length === 0 ? (
              <div className="py-4 text-center text-xs text-[#9E99B5]">
                No execution logs recorded yet.
              </div>
            ) : (
              <div className="space-y-2.5">
                {recentLogs.map((log, i) => {
                  const ok = log.statusCode === 200;
                  const warn = log.statusCode === 429;
                  return (
                    <button
                      key={log.id}
                      type="button"
                      onClick={() => onInspectLog(log)}
                      className="w-full flex items-center justify-between gap-2 text-left py-1.5 px-2 -mx-2 rounded-[9px] hover:bg-[#191330] transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`w-6 h-6 rounded-[7px] flex items-center justify-center shrink-0 ${
                            ok && i === 0
                              ? 'bg-[#102A26] text-[#34D399]'
                              : warn
                              ? 'bg-[#2E2212] text-[#FBBF24]'
                              : ok
                              ? 'bg-[#13223F] text-[#38BDF8]'
                              : 'bg-[#2F1522] text-[#F87171]'
                          }`}
                        >
                          {ok ? (
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          ) : (
                            <FileText className="w-3.5 h-3.5" />
                          )}
                        </span>
                        <div className="min-w-0">
                          <div className="text-xs text-[#E8E4F8] truncate">
                            {log.agentName}
                          </div>
                          <div className="font-mono text-[10px] text-[#8E89A6] truncate">
                            {log.id} · {log.statusCode} · {log.latencyMs}ms
                          </div>
                        </div>
                      </div>
                      <span className="font-mono text-[10px] text-[#8E89A6] shrink-0">
                        {log.timestamp}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Bottom 3-Column Row */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-4 bg-[#100D1E] border border-[#241C40] rounded-[16px] p-5">
          <div className="flex items-center gap-2 mb-4">
            <Zap className="w-4 h-4 text-[#FBBF24]" />
            <h2 className="font-display text-sm sm:text-base font-semibold text-white">
              Quick Actions
            </h2>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <button
              type="button"
              onClick={onOpenDeploy}
              className="bg-[#16112B] hover:bg-[#1F183D] border border-[#2B224B] hover:border-[#8B5CF6] rounded-[12px] p-3 flex flex-col items-center justify-center text-center gap-2 transition-colors cursor-pointer"
            >
              <div className="w-9 h-9 rounded-[9px] bg-[#241A47] flex items-center justify-center">
                <Rocket className="w-4 h-4 text-[#A78BFA]" />
              </div>
              <span className="text-[11px] font-medium text-[#E4DFF5] leading-tight">
                Deploy Agent
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (primaryAgentId) {
                  onRunAgent(primaryAgentId);
                } else {
                  onNavigate?.('playground');
                }
              }}
              className="bg-[#16112B] hover:bg-[#1F183D] border border-[#2B224B] hover:border-[#EC4899] rounded-[12px] p-3 flex flex-col items-center justify-center text-center gap-2 transition-colors cursor-pointer"
            >
              <div className="w-9 h-9 rounded-[9px] bg-[#2E1632] flex items-center justify-center">
                <Terminal className="w-4 h-4 text-[#F472B6]" />
              </div>
              <span className="text-[11px] font-medium text-[#E4DFF5] leading-tight">
                Open Playground
              </span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate?.('network')}
              className="bg-[#16112B] hover:bg-[#1F183D] border border-[#2B224B] hover:border-[#FBBF24] rounded-[12px] p-3 flex flex-col items-center justify-center text-center gap-2 transition-colors cursor-pointer"
            >
              <div className="w-9 h-9 rounded-[9px] bg-[#2D2214] flex items-center justify-center">
                <Database className="w-4 h-4 text-[#FBBF24]" />
              </div>
              <span className="text-[11px] font-medium text-[#E4DFF5] leading-tight">
                Manage Memory
              </span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate?.('billing')}
              className="bg-[#16112B] hover:bg-[#1F183D] border border-[#2B224B] hover:border-[#38BDF8] rounded-[12px] p-3 flex flex-col items-center justify-center text-center gap-2 transition-colors cursor-pointer"
            >
              <div className="w-9 h-9 rounded-[9px] bg-[#182242] flex items-center justify-center">
                <Settings className="w-4 h-4 text-[#A78BFA]" />
              </div>
              <span className="text-[11px] font-medium text-[#E4DFF5] leading-tight">
                Settings
              </span>
            </button>
          </div>
        </div>

        <div className="lg:col-span-5 bg-[#100D1E] border border-[#241C40] rounded-[16px] p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#A78BFA]" />
              <h2 className="font-display text-sm sm:text-base font-semibold text-white">
                Starter Blueprints
              </h2>
            </div>
            <button
              type="button"
              onClick={onOpenDeploy}
              className="text-xs font-medium text-[#C4B5FD] hover:text-white inline-flex items-center gap-1 cursor-pointer"
            >
              <span>Deploy Studio</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {[
              {
                title: 'Chat Assistant',
                desc: 'Build a smart chat agent',
                icon: Bot,
                iconBg: 'bg-[#29194A] text-[#C084FC]',
              },
              {
                title: 'Data Pipeline',
                desc: 'Process & analyze data',
                icon: Database,
                iconBg: 'bg-[#2B2214] text-[#FBBF24]',
              },
              {
                title: 'Automation Agent',
                desc: 'Automate workflows',
                icon: Zap,
                iconBg: 'bg-[#33162D] text-[#F472B6]',
              },
            ].map((tpl) => {
              const Icon = tpl.icon;
              return (
                <button
                  key={tpl.title}
                  type="button"
                  onClick={onOpenDeploy}
                  className="text-left bg-[#16112B] hover:bg-[#1D1638] border border-[#2B224B] hover:border-[#8B5CF6] rounded-[13px] p-3.5 flex flex-col justify-between gap-3 transition-colors group cursor-pointer"
                >
                  <div className={`w-8 h-8 rounded-[9px] flex items-center justify-center ${tpl.iconBg}`}>
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="flex items-end justify-between gap-2">
                    <div>
                      <div className="text-xs font-semibold text-white">{tpl.title}</div>
                      <div className="text-[11px] text-[#9E99B5] mt-0.5 leading-snug">
                        {tpl.desc}
                      </div>
                    </div>
                    <span className="w-6 h-6 rounded-full bg-[#241B44] group-hover:bg-[#7C3AED] text-[#C4B5FD] group-hover:text-white flex items-center justify-center shrink-0 transition-colors">
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-3 rounded-[16px] p-[1px] bg-gradient-to-br from-[#8B5CF6]/70 via-[#4C1D95]/60 to-[#EC4899]/70">
          <div className="relative h-full overflow-hidden rounded-[15px] bg-gradient-to-br from-[#1C123B] via-[#181033] to-[#261233] p-5 flex flex-col justify-between">
            <Crown
              className="pointer-events-none absolute -right-3 -bottom-3 w-24 h-24 text-[#8B5CF6]/15 rotate-12"
              aria-hidden="true"
            />
            <div className="relative z-10">
              <div className="flex items-center gap-2 mb-2">
                <Crown className="w-4 h-4 text-[#FBBF24]" />
                <h2 className="font-display text-sm sm:text-base font-bold text-white">
                  Go Pro. Unlock More.
                </h2>
              </div>
              <p className="text-xs text-[#C7C0DE] leading-relaxed">
                Get advanced features, higher limits and priority support.
              </p>
            </div>

            <button
              type="button"
              onClick={() => onNavigate?.('billing')}
              className="relative z-10 mt-4 w-fit inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-full bg-gradient-to-r from-[#EC4899] via-[#F43F5E] to-[#FBBF24] hover:brightness-110 text-[#080710] shadow-[0_6px_18px_rgba(236,72,153,0.3)] transition-all cursor-pointer"
            >
              <span>Upgrade Now</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
