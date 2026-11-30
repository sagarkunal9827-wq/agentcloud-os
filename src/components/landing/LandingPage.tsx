import { useEffect, useState } from 'react';
import {
  Activity,
  ArrowRight,
  BarChart3,
  Bot,
  ChevronDown,
  CloudUpload,
  Code2,
  CreditCard,
  Database,
  FileText,
  Github,
  Heart,
  Hexagon,
  Home,
  Layers,
  MessageSquare,
  Moon,
  Play,
  RefreshCw,
  Rocket,
  Search,
  Settings,
  Sun,
  Terminal,
  X,
  Youtube,
  Zap,
} from 'lucide-react';
import type { ConsoleRoute } from '../../types/agentcloud';
import { agentService, type HealthTelemetry } from '../../services/agentService';
import { appConfig } from '../../services/config';
import { KlyraLogo } from '../Logo';
import { CyberGlobeVisual } from '../KlyraVisuals';

interface LandingPageProps {
  authenticated: boolean;
  onNavigateAuth: (mode?: 'signin' | 'signup', targetRoute?: ConsoleRoute) => void;
  onLaunchConsole: (targetRoute?: ConsoleRoute) => void;
}

const MINI_SIDEBAR: Array<{
  label: string;
  route: ConsoleRoute;
  icon: typeof Home;
  active?: boolean;
}> = [
  { label: 'Overview', route: 'overview', icon: Home, active: true },
  { label: 'Agent Registry', route: 'registry', icon: Layers },
  { label: 'Deploy Studio', route: 'deploy', icon: Rocket },
  { label: 'Playground', route: 'playground', icon: Play },
  { label: 'Logs', route: 'observability', icon: FileText },
  { label: 'Memory', route: 'network', icon: Database },
  { label: 'Settings', route: 'billing', icon: Settings },
  { label: 'Billing', route: 'billing', icon: CreditCard },
];

const FEATURE_CARDS: Array<{
  title: string;
  desc: string;
  route: ConsoleRoute;
  icon: typeof Zap;
  iconColor: string;
  iconBg: string;
  linkColor: string;
}> = [
  {
    title: 'Powerful Agent Runtime',
    desc: 'Invoke Gemini-backed agents through authenticated REST endpoints with live latency tracking.',
    route: 'playground',
    icon: Zap,
    iconColor: 'text-[#FBBF24]',
    iconBg: 'bg-[#FBBF24]/15 border-[#FBBF24]/30',
    linkColor: 'text-[#EC4899]',
  },
  {
    title: 'One-Click Deployment',
    desc: 'Publish agents with scoped tool permissions, memory policies, and per-call pricing.',
    route: 'deploy',
    icon: CloudUpload,
    iconColor: 'text-[#A855F7]',
    iconBg: 'bg-[#8B5CF6]/15 border-[#8B5CF6]/35',
    linkColor: 'text-[#A855F7]',
  },
  {
    title: 'Visual Workflow Studio',
    desc: 'Compose sequential multi-agent DAG pipelines and isolated Memory Cloud namespaces.',
    route: 'network',
    icon: Hexagon,
    iconColor: 'text-[#FBBF24]',
    iconBg: 'bg-[#FBBF24]/15 border-[#FBBF24]/30',
    linkColor: 'text-[#FBBF24]',
  },
  {
    title: 'Real-Time Analytics',
    desc: 'Inspect persisted HTTP status codes, token accounting, trace spans, and billing receipts.',
    route: 'observability',
    icon: BarChart3,
    iconColor: 'text-[#EC4899]',
    iconBg: 'bg-[#EC4899]/15 border-[#EC4899]/35',
    linkColor: 'text-[#EC4899]',
  },
];

const LIFECYCLE_STEPS: Array<{
  title: string;
  desc: string;
  icon: typeof Code2;
  iconColor: string;
  bgGlow: string;
  route: ConsoleRoute;
}> = [
  {
    title: 'Build',
    desc: 'Test prompts and parameters',
    icon: Code2,
    iconColor: 'text-[#38BDF8]',
    bgGlow: 'from-[#3B82F6]/20 to-[#1E1638]',
    route: 'playground',
  },
  {
    title: 'Deploy',
    desc: 'Publish live endpoints',
    icon: Rocket,
    iconColor: 'text-[#60A5FA]',
    bgGlow: 'from-[#6366F1]/20 to-[#1E1638]',
    route: 'deploy',
  },
  {
    title: 'Monitor',
    desc: 'Trace every execution',
    icon: Activity,
    iconColor: 'text-[#A855F7]',
    bgGlow: 'from-[#8B5CF6]/20 to-[#1E1638]',
    route: 'observability',
  },
  {
    title: 'Grow',
    desc: 'Meter usage & billing',
    icon: Zap,
    iconColor: 'text-[#FBBF24]',
    bgGlow: 'from-[#FBBF24]/20 to-[#1E1638]',
    route: 'billing',
  },
];

export function LandingPage({
  authenticated,
  onNavigateAuth,
  onLaunchConsole,
}: LandingPageProps) {
  const [docsOpen, setDocsOpen] = useState(false);
  const [resourcesOpen, setResourcesOpen] = useState(false);
  const [ambientWarm, setAmbientWarm] = useState(false);
  const [health, setHealth] = useState<HealthTelemetry | null>(null);
  const [healthLoading, setHealthLoading] = useState(false);
  const [healthError, setHealthError] = useState<string | null>(null);

  const probeHealth = async () => {
    setHealthLoading(true);
    setHealthError(null);
    try {
      const data = await agentService.fetchHealthTelemetry();
      setHealth(data);
    } catch (err: unknown) {
      setHealthError(err instanceof Error ? err.message : 'Unable to reach /api/health');
    } finally {
      setHealthLoading(false);
    }
  };

  useEffect(() => {
    void probeHealth();
  }, []);

  const openRoute = (route: ConsoleRoute) => {
    if (authenticated) {
      onLaunchConsole(route);
    } else {
      onNavigateAuth('signup', route);
    }
  };

  return (
    <div
      id="top"
      className="min-h-screen bg-[#07060D] text-white selection:bg-[#EC4899]/30 relative overflow-x-hidden"
    >
      {/* Atmospheric Cosmic Glow Backdrop */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
        <div
          className={`absolute -top-32 left-1/4 w-[620px] h-[420px] rounded-full blur-[130px] transition-colors duration-500 ${
            ambientWarm ? 'bg-[#EC4899]/20' : 'bg-[#7C3AED]/20'
          }`}
        />
        <div className="absolute top-[160px] right-[-80px] w-[520px] h-[420px] rounded-full bg-[#EC4899]/14 blur-[140px]" />
        <div className="absolute bottom-[8%] left-[-60px] w-[420px] h-[360px] rounded-full bg-[#8B5CF6]/15 blur-[130px]" />
      </div>

      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-40 h-16 border-b border-[#221D35]/80 bg-[#07060D]/85 backdrop-blur-md">
        <div className="max-w-[1220px] mx-auto h-full px-5 sm:px-6 flex items-center justify-between gap-4">
          <a href="#top" className="flex items-center gap-2.5 shrink-0">
            <KlyraLogo size={26} />
            <span className="font-display font-bold text-lg tracking-tight text-white">Klyra</span>
          </a>

          <nav className="hidden md:flex items-center gap-2 text-sm text-[#A5A1B8]" aria-label="Primary">
            <a
              href="#top"
              className="px-4 py-1.5 rounded-[10px] bg-gradient-to-r from-[#7C3AED] to-[#6366F1] text-white font-medium shadow-[0_0_20px_rgba(124,58,237,0.4)] whitespace-nowrap"
            >
              Home
            </a>
            <a
              href="#features"
              className="px-3 py-1.5 rounded-[10px] hover:text-white transition-colors whitespace-nowrap"
            >
              Features
            </a>
            <button
              type="button"
              onClick={() => setDocsOpen(true)}
              className="px-3 py-1.5 rounded-[10px] hover:text-white transition-colors whitespace-nowrap cursor-pointer"
            >
              Docs
            </button>
            <a
              href="#pricing"
              className="px-3 py-1.5 rounded-[10px] hover:text-white transition-colors whitespace-nowrap"
            >
              Pricing
            </a>
            <div className="relative">
              <button
                type="button"
                onClick={() => setResourcesOpen((prev) => !prev)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-[10px] hover:text-white transition-colors whitespace-nowrap cursor-pointer"
              >
                Resources
                <ChevronDown className="w-3.5 h-3.5" />
              </button>
              {resourcesOpen && (
                <div className="absolute left-0 mt-2 w-52 bg-[#120F20] border border-[#2C2446] rounded-[12px] p-1.5 shadow-2xl z-50">
                  {[
                    { label: 'Agent Registry', route: 'registry' as ConsoleRoute },
                    { label: 'Deploy Studio', route: 'deploy' as ConsoleRoute },
                    { label: 'Playground', route: 'playground' as ConsoleRoute },
                    { label: 'Observability & Logs', route: 'observability' as ConsoleRoute },
                  ].map((item) => (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => {
                        setResourcesOpen(false);
                        openRoute(item.route);
                      }}
                      className="w-full text-left px-3 py-2 text-xs text-[#C7C2DA] hover:text-white hover:bg-[#1E1833] rounded-[8px] cursor-pointer"
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </nav>

          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setAmbientWarm((prev) => !prev)}
              aria-label="Toggle ambient accent glow"
              className="hidden sm:inline-flex items-center justify-center w-9 h-9 rounded-full bg-[#131021] border border-[#2B2344] text-[#D4CEE8] hover:text-white transition-colors cursor-pointer"
            >
              {ambientWarm ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => (authenticated ? onLaunchConsole('overview') : onNavigateAuth('signin'))}
              className="px-3.5 py-2 text-sm font-medium text-[#E5E2F2] hover:text-white bg-[#131021] hover:bg-[#1B1630] border border-[#2B2344] rounded-[10px] transition-colors whitespace-nowrap cursor-pointer"
            >
              {authenticated ? 'Console' : 'Sign In'}
            </button>
            <button
              type="button"
              onClick={() => openRoute('overview')}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold bg-gradient-to-r from-[#EC4899] via-[#F43F5E] to-[#FBBF24] hover:brightness-110 text-[#080710] rounded-[10px] shadow-[0_0_24px_rgba(236,72,153,0.35)] transition-all whitespace-nowrap cursor-pointer"
            >
              Get Started
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </header>

      <main className="relative z-10">
        {/* Hero Section */}
        <section className="max-w-[1220px] mx-auto px-5 sm:px-6 pt-12 pb-16 lg:pt-16 lg:pb-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-center">
            {/* Hero Left */}
            <div className="lg:col-span-6">
              <div className="inline-flex items-center gap-3 px-3.5 py-1.5 rounded-full bg-[#131022] border border-[#2A2242] text-xs mb-6">
                <span
                  className={`inline-flex items-center gap-1.5 font-medium ${
                    healthError ? 'text-[#F87171]' : 'text-[#34D399]'
                  }`}
                >
                  <span
                    className={`w-2 h-2 rounded-full ${
                      healthError
                        ? 'bg-[#F87171] shadow-[0_0_8px_#F87171]'
                        : 'bg-[#34D399] shadow-[0_0_8px_#34D399]'
                    }`}
                  />
                  {healthError ? 'Probe Error' : health ? 'System Online' : 'Checking Runtime'}
                </span>
                <span className="text-[#453B66]">|</span>
                <span className="text-[#C9C3DF] font-mono">
                  {health ? `${health.runtime} · ${health.pingMs}ms` : 'Connecting /api/health'}
                </span>
              </div>

              <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.35rem] font-bold tracking-tight leading-[1.08] text-white mb-5">
                Deploy, Orchestrate and Scale{' '}
                <span className="bg-gradient-to-r from-[#EC4899] via-[#F472B6] to-[#FBBF24] bg-clip-text text-transparent">
                  AI Agents
                </span>
              </h1>

              <p className="text-base sm:text-lg text-[#A5A1B8] leading-relaxed max-w-xl mb-8">
                Klyra is your production platform to build, deploy, trace, and monetize intelligent
                AI agents over persistent backend APIs.
              </p>

              <div className="flex flex-wrap items-center gap-3.5 mb-9">
                <button
                  type="button"
                  onClick={() => openRoute('overview')}
                  className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold bg-gradient-to-r from-[#EC4899] via-[#F43F5E] to-[#FBBF24] hover:brightness-110 text-[#080710] rounded-full shadow-[0_8px_30px_rgba(236,72,153,0.35)] transition-all whitespace-nowrap cursor-pointer"
                >
                  {authenticated ? 'Open Console' : 'Create Workspace'}
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setDocsOpen(true)}
                  className="inline-flex items-center gap-2 px-5 py-3 text-sm font-medium bg-[#120F20] hover:bg-[#1B1630] text-white border border-[#2E2649] rounded-full transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Terminal className="w-4 h-4 text-[#C4B5FD]" />
                  API Quickstart
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-4 text-xs font-mono text-[#B8B3CC]">
                <span>
                  Gemini Server:{' '}
                  <strong className={health?.geminiConfigured ? 'text-[#34D399]' : 'text-[#FBBF24]'}>
                    {health ? (health.geminiConfigured ? 'Configured' : 'Key Unset') : '...'}
                  </strong>
                </span>
                <span className="text-[#453B66]">·</span>
                <span>
                  API Origin:{' '}
                  <strong className="text-white">{appConfig.apiBaseUrl || 'Same-origin /api'}</strong>
                </span>
              </div>
            </div>

            {/* Hero Right: Live Server Telemetry Console Card */}
            <div className="lg:col-span-6 relative">
              <div
                className="pointer-events-none absolute -inset-3 rounded-[28px] bg-gradient-to-tr from-[#EC4899]/35 via-[#8B5CF6]/25 to-[#FBBF24]/35 blur-xl opacity-80"
                aria-hidden="true"
              />

              <div className="relative rounded-[22px] p-[1.5px] bg-gradient-to-tr from-[#EC4899]/70 via-[#8B5CF6]/50 to-[#FBBF24]/70 shadow-[0_24px_70px_rgba(124,58,237,0.35)]">
                <div className="bg-[#0D0B18] rounded-[21px] overflow-hidden">
                  <div className="grid grid-cols-12 min-h-[345px]">
                    {/* Mini Console Sidebar */}
                    <div className="hidden sm:flex sm:col-span-4 border-r border-[#211B36] bg-[#0A0814] p-3 flex-col justify-between">
                      <div>
                        <div className="flex items-center gap-2 px-2 py-1.5 mb-3">
                          <KlyraLogo size={18} />
                          <span className="font-display font-bold text-xs text-white">Klyra</span>
                        </div>
                        <div className="space-y-1">
                          {MINI_SIDEBAR.map((item) => {
                            const Icon = item.icon;
                            return (
                              <button
                                key={item.label}
                                type="button"
                                onClick={() => openRoute(item.route)}
                                className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-[8px] text-[11px] transition-colors cursor-pointer ${
                                  item.active
                                    ? 'bg-gradient-to-r from-[#7C3AED] to-[#6366F1] text-white font-medium shadow-[0_4px_14px_rgba(124,58,237,0.45)]'
                                    : 'text-[#9590AC] hover:text-white hover:bg-[#151126]'
                                }`}
                              >
                                <Icon className="w-3 h-3 shrink-0" />
                                <span className="truncate">{item.label}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    {/* Mini Console Main Body */}
                    <div className="col-span-12 sm:col-span-8 p-3.5 sm:p-4 flex flex-col justify-between gap-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex-1 flex items-center gap-2 px-2.5 py-1.5 rounded-[8px] bg-[#141024] border border-[#241E3A] text-[11px] text-[#8E89A6]">
                          <Search className="w-3 h-3 shrink-0" />
                          <span className="truncate font-mono">/api/health telemetry</span>
                        </div>
                        <button
                          type="button"
                          onClick={probeHealth}
                          disabled={healthLoading}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[8px] bg-[#1D1633] hover:bg-[#271F44] border border-[#322658] text-[10px] font-mono text-white cursor-pointer"
                        >
                          <RefreshCw className={`w-3 h-3 ${healthLoading ? 'animate-spin' : ''}`} />
                          Ping
                        </button>
                      </div>

                      {/* 3 Live Backend Metric Cards */}
                      <div className="grid grid-cols-3 gap-2">
                        <div className="bg-[#141024] border border-[#251F3C] rounded-[10px] p-2.5">
                          <div className="text-[10px] text-[#9E99B5] mb-1">Persisted Agents</div>
                          <div className="flex items-center justify-between">
                            <span className="font-display font-bold text-base text-white tabular-nums">
                              {health ? String(health.persistedAgents).padStart(2, '0') : '--'}
                            </span>
                            <Bot className="w-3.5 h-3.5 text-[#38BDF8]" />
                          </div>
                        </div>
                        <div className="bg-[#141024] border border-[#251F3C] rounded-[10px] p-2.5">
                          <div className="text-[10px] text-[#9E99B5] mb-1">Workspaces</div>
                          <div className="flex items-center justify-between">
                            <span className="font-display font-bold text-base text-white tabular-nums">
                              {health ? String(health.registeredUsers).padStart(2, '0') : '--'}
                            </span>
                            <CloudUpload className="w-3.5 h-3.5 text-[#60A5FA]" />
                          </div>
                        </div>
                        <div className="bg-[#141024] border border-[#251F3C] rounded-[10px] p-2.5">
                          <div className="text-[10px] text-[#9E99B5] mb-1">Executions</div>
                          <div className="flex items-center justify-between">
                            <span className="font-display font-bold text-base text-white tabular-nums">
                              {health ? health.persistedExecutions.toLocaleString() : '--'}
                            </span>
                            <Activity className="w-3.5 h-3.5 text-[#FBBF24]" />
                          </div>
                        </div>
                      </div>

                      {/* Execution Architecture + Live Probe Status */}
                      <div className="grid grid-cols-12 gap-2.5 flex-1">
                        <div className="col-span-7 bg-[#141024] border border-[#251F3C] rounded-[12px] p-3 flex flex-col justify-between">
                          <div className="flex items-center justify-between gap-2 mb-2">
                            <span className="text-[11px] font-semibold text-white">
                              Runtime Pipeline
                            </span>
                            <span className="text-[10px] font-mono text-[#EC4899]">
                              POST /api/v1
                            </span>
                          </div>

                          <div className="flex items-center justify-between gap-1.5 my-1">
                            <span className="px-2 py-1 text-[10px] font-mono rounded-[6px] border bg-[#1D1733] border-[#302652] text-[#C8C2DF]">
                              Auth
                            </span>
                            <ArrowRight className="w-3 h-3 text-[#EC4899] shrink-0" />
                            <div className="w-8 h-8 rounded-[9px] flex items-center justify-center border bg-[#1B1433] border-[#382C61]">
                              <KlyraLogo size={17} />
                            </div>
                            <ArrowRight className="w-3 h-3 text-[#EC4899] shrink-0" />
                            <span className="px-2 py-1 text-[10px] font-mono rounded-[6px] border bg-[#122620] border-[#34D399]/40 text-[#34D399]">
                              Gemini
                            </span>
                          </div>

                          <div className="text-[10px] font-mono text-[#9E99B5] truncate">
                            {healthError
                              ? healthError
                              : health
                              ? `Checked ${new Date(health.timestamp).toLocaleTimeString()}`
                              : 'Probing backend...'}
                          </div>
                        </div>

                        <div className="col-span-5 bg-[#141024] border border-[#251F3C] rounded-[12px] p-3 flex flex-col justify-between items-center text-center">
                          <div className="w-full text-left">
                            <div className="text-[11px] font-semibold text-white">Live Probe</div>
                            <div
                              className={`inline-flex items-center gap-1 text-[10px] mt-0.5 ${
                                healthError ? 'text-[#F87171]' : 'text-[#34D399]'
                              }`}
                            >
                              <span
                                className={`w-1.5 h-1.5 rounded-full ${
                                  healthError ? 'bg-[#F87171]' : 'bg-[#34D399]'
                                }`}
                              />
                              {healthError ? 'Offline' : 'Healthy'}
                            </div>
                          </div>

                          <div className="relative w-14 h-14 flex items-center justify-center my-1">
                            <svg viewBox="0 0 48 48" className="w-full h-full -rotate-90">
                              <circle
                                cx="24"
                                cy="24"
                                r="19"
                                fill="none"
                                stroke="#231C3A"
                                strokeWidth="4"
                              />
                              <circle
                                cx="24"
                                cy="24"
                                r="19"
                                fill="none"
                                stroke={healthError ? '#F87171' : '#34D399'}
                                strokeWidth="4"
                                strokeDasharray={health ? '119 120' : '40 120'}
                                strokeLinecap="round"
                              />
                            </svg>
                            <div className="absolute inset-0 flex flex-col items-center justify-center">
                              <span className="font-mono text-[10px] font-bold text-white leading-none tabular-nums">
                                {health ? `${health.pingMs}ms` : '--'}
                              </span>
                            </div>
                          </div>
                          <div className="text-[10px] text-[#9E99B5]">API Latency</div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 4 Core Feature Cards */}
        <section id="features" className="max-w-[1220px] mx-auto px-5 sm:px-6 pb-20">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {FEATURE_CARDS.map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.title}
                  className="bg-[#110E1D]/90 border border-[#251E3D] hover:border-[#49377B] rounded-[16px] p-5 flex flex-col justify-between transition-colors"
                >
                  <div>
                    <div
                      className={`w-10 h-10 rounded-[10px] border ${card.iconBg} flex items-center justify-center mb-4`}
                    >
                      <Icon className={`w-5 h-5 ${card.iconColor}`} />
                    </div>
                    <h2 className="font-display text-base font-semibold text-white mb-2">
                      {card.title}
                    </h2>
                    <p className="text-xs sm:text-sm text-[#A5A1B8] leading-relaxed mb-4">
                      {card.desc}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => openRoute(card.route)}
                    className={`inline-flex items-center gap-1.5 text-xs font-medium ${card.linkColor} hover:underline w-fit cursor-pointer`}
                  >
                    Open Module
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        </section>

        {/* Lifecycle Section */}
        <section className="max-w-[1220px] mx-auto px-5 sm:px-6 pb-24">
          <div className="bg-[#0D0A17]/80 border border-[#231D38] rounded-[22px] p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-4">
              <div className="inline-block px-3 py-1 rounded-full bg-[#241942] border border-[#443178] text-[11px] font-medium text-[#C084FC] mb-4">
                Simple. Powerful. Flexible.
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white mb-3">
                Your Complete AI Agent Lifecycle
              </h2>
              <p className="text-sm text-[#A5A1B8] leading-relaxed mb-6">
                From prompt validation to persistent API keys and live trace inspection — Klyra
                handles the full control plane.
              </p>
              <button
                type="button"
                onClick={() => openRoute('overview')}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-semibold bg-gradient-to-r from-[#EC4899] via-[#F43F5E] to-[#FBBF24] hover:brightness-110 text-[#080710] rounded-full shadow-[0_6px_24px_rgba(236,72,153,0.3)] transition-all cursor-pointer"
              >
                Explore Platform
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            <div className="lg:col-span-8">
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 items-stretch">
                {LIFECYCLE_STEPS.map((step, idx) => {
                  const Icon = step.icon;
                  return (
                    <div key={step.title} className="relative flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openRoute(step.route)}
                        className={`w-full h-full bg-gradient-to-b ${step.bgGlow} border border-[#2C2447] hover:border-[#EC4899]/60 rounded-[16px] p-5 text-center flex flex-col items-center justify-center transition-all cursor-pointer`}
                      >
                        <div className="w-11 h-11 rounded-[12px] bg-[#130F24] border border-[#2E254B] flex items-center justify-center mb-3">
                          <Icon className={`w-5 h-5 ${step.iconColor}`} />
                        </div>
                        <h3 className="font-display text-sm font-semibold text-white mb-1">
                          {step.title}
                        </h3>
                        <p className="text-[11px] text-[#A5A1B8] leading-snug">{step.desc}</p>
                      </button>
                      {idx < LIFECYCLE_STEPS.length - 1 && (
                        <ArrowRight className="hidden xl:block w-4 h-4 text-[#EC4899] shrink-0" />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* Live Telemetry + Pricing Section */}
        <section id="pricing" className="max-w-[1220px] mx-auto px-5 sm:px-6 pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-12 gap-6 items-center">
              <div className="sm:col-span-7 flex justify-center">
                <CyberGlobeVisual className="w-56 h-48" />
              </div>
              <div className="sm:col-span-5 space-y-5">
                <div>
                  <div className="font-display text-2xl sm:text-3xl font-bold text-white tabular-nums">
                    {health ? health.registeredUsers.toLocaleString() : '—'}
                  </div>
                  <div className="text-xs text-[#A5A1B8]">Registered Workspaces</div>
                </div>
                <div>
                  <div className="font-display text-2xl sm:text-3xl font-bold text-white tabular-nums">
                    {health ? health.persistedAgents.toLocaleString() : '—'}
                  </div>
                  <div className="text-xs text-[#A5A1B8]">Persisted Agents</div>
                </div>
                <div>
                  <div className="font-display text-2xl sm:text-3xl font-bold text-white tabular-nums">
                    {health ? health.persistedExecutions.toLocaleString() : '—'}
                  </div>
                  <div className="text-xs text-[#A5A1B8]">Logged Executions</div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7">
              <div className="text-center mb-8">
                <div className="inline-block px-3.5 py-1 rounded-full bg-[#241942] border border-[#443178] text-[11px] font-medium text-[#C084FC] mb-3">
                  Simple & Transparent Pricing
                </div>
                <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
                  Plans for Every Builder
                </h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-stretch">
                {/* Starter */}
                <div className="bg-[#110E1D] border border-[#261F3E] rounded-[16px] p-5 flex flex-col justify-between">
                  <div>
                    <h3 className="font-display text-base font-semibold text-white">Developer</h3>
                    <p className="text-[11px] text-[#A5A1B8] mb-5">10k credits · up to 5 agents</p>
                    <div className="font-display text-3xl font-bold text-white mb-6">Free</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => openRoute('overview')}
                    className="w-full py-2.5 px-4 text-xs font-medium bg-[#181329] hover:bg-[#231B3C] text-white border border-[#322854] rounded-full transition-colors cursor-pointer"
                  >
                    Get Started
                  </button>
                </div>

                {/* Pro */}
                <div className="relative rounded-[17px] p-[1.5px] bg-gradient-to-b from-[#FBBF24] via-[#EC4899] to-[#8B5CF6] shadow-[0_12px_40px_rgba(236,72,153,0.25)]">
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-0.5 rounded-full bg-[#FBBF24] text-[#080710] text-[10px] font-bold whitespace-nowrap shadow">
                    Most Popular
                  </div>
                  <div className="h-full bg-[#151026] rounded-[16px] p-5 flex flex-col justify-between">
                    <div>
                      <h3 className="font-display text-base font-semibold text-white">Pro</h3>
                      <p className="text-[11px] text-[#C8C2DF] mb-5">250k credits · unlimited agents</p>
                      <div className="flex items-baseline gap-1 mb-6">
                        <span className="font-display text-3xl font-bold text-white tabular-nums">
                          $29
                        </span>
                        <span className="text-xs text-[#A5A1B8]">/mo</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => openRoute('billing')}
                      className="w-full py-2.5 px-4 text-xs font-semibold bg-gradient-to-r from-[#EC4899] via-[#F43F5E] to-[#FBBF24] hover:brightness-110 text-[#080710] rounded-full transition-all cursor-pointer"
                    >
                      Upgrade via Billing
                    </button>
                  </div>
                </div>

                {/* Enterprise */}
                <div className="bg-[#110E1D] border border-[#261F3E] rounded-[16px] p-5 flex flex-col justify-between">
                  <div>
                    <h3 className="font-display text-base font-semibold text-white">Enterprise</h3>
                    <p className="text-[11px] text-[#A5A1B8] mb-5">1M credits · dedicated SLA</p>
                    <div className="font-display text-2xl font-bold text-white mb-6 tabular-nums">
                      $299<span className="text-xs text-[#A5A1B8] font-normal">/mo</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => openRoute('billing')}
                    className="w-full py-2.5 px-4 text-xs font-medium bg-[#181329] hover:bg-[#231B3C] text-white border border-[#322854] rounded-full transition-colors cursor-pointer"
                  >
                    Configure Plan
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="relative z-10 border-t border-[#221D35] bg-[#07060D]">
        <div className="max-w-[1220px] mx-auto px-5 sm:px-6 py-7 flex flex-col md:flex-row items-center justify-between gap-5 text-xs text-[#A5A1B8]">
          <div className="flex flex-wrap items-center gap-6">
            <a href="#top" className="flex items-center gap-2 text-white font-display font-bold text-base">
              <KlyraLogo size={22} />
              <span>Klyra</span>
            </a>
            <div className="flex flex-wrap items-center gap-5">
              <a href="#top" className="hover:text-white transition-colors">
                Home
              </a>
              <a href="#features" className="hover:text-white transition-colors">
                Features
              </a>
              <button
                type="button"
                onClick={() => setDocsOpen(true)}
                className="hover:text-white transition-colors cursor-pointer"
              >
                Docs
              </button>
              <a href="#pricing" className="hover:text-white transition-colors">
                Pricing
              </a>
              <button
                type="button"
                onClick={() => openRoute('observability')}
                className="hover:text-white transition-colors cursor-pointer"
              >
                Logs
              </button>
            </div>
          </div>

          <div className="flex items-center gap-5">
            <div className="flex items-center gap-3 text-[#C8C2DF]">
              <a href="#top" aria-label="GitHub" className="hover:text-white transition-colors">
                <Github className="w-4 h-4" />
              </a>
              <a href="#top" aria-label="CLI" className="hover:text-white transition-colors">
                <Terminal className="w-4 h-4" />
              </a>
              <a href="#top" aria-label="YouTube" className="hover:text-white transition-colors">
                <Youtube className="w-4 h-4" />
              </a>
              <a href="#top" aria-label="Community" className="hover:text-white transition-colors">
                <MessageSquare className="w-4 h-4" />
              </a>
            </div>
            <span className="inline-flex items-center gap-1.5 text-[#C8C2DF]">
              Build. Deploy. Scale.
              <Heart className="w-3.5 h-3.5 text-[#EC4899] fill-[#EC4899]" />
            </span>
          </div>
        </div>
      </footer>

      {/* Klyra Docs Drawer */}
      {docsOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label="Klyra Documentation"
        >
          <div className="w-full max-w-lg bg-[#0D0A18] border-l border-[#261F3E] h-full p-6 overflow-y-auto flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between pb-4 border-b border-[#261F3E]">
                <div className="flex items-center gap-2.5">
                  <KlyraLogo size={22} />
                  <h2 className="font-display text-lg font-semibold text-white">
                    Klyra API & Runtime Quickstart
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setDocsOpen(false)}
                  aria-label="Close documentation"
                  className="p-1.5 rounded-lg text-[#A5A1B8] hover:text-white hover:bg-[#19132D] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="mt-6 space-y-5 text-sm text-[#A5A1B8]">
                <div>
                  <h3 className="text-white font-semibold mb-1.5">1. Invoke a Deployed Agent</h3>
                  <pre className="bg-[#07060D] border border-[#261F3E] rounded-[10px] p-3.5 text-xs font-mono text-[#E5E2F2] overflow-x-auto">
{`curl -X POST ${appConfig.runtimeEndpoint}/agents/klyra_research_01/run \\
  -H "Authorization: Bearer klyra_live_..." \\
  -H "Content-Type: application/json" \\
  -d '{"input":"Summarize Q3 GPU cluster utilization"}'`}
                  </pre>
                </div>

                <div>
                  <h3 className="text-white font-semibold mb-1.5">2. Memory Isolation Modes</h3>
                  <ul className="space-y-1.5 text-xs font-mono">
                    <li><span className="text-[#EC4899]">Stateless</span> · Zero retention across calls</li>
                    <li><span className="text-[#A855F7]">Persistent</span> · Agent-scoped vector store with TTL</li>
                    <li><span className="text-[#34D399]">Shared</span> · Multi-agent DAG handoff state</li>
                    <li><span className="text-[#FBBF24]">Team</span> · Workspace-wide shared knowledge</li>
                  </ul>
                </div>

                <div>
                  <h3 className="text-white font-semibold mb-1.5">3. Razorpay Billing Verification</h3>
                  <p className="text-xs leading-relaxed">
                    Orders are created server-side on <code className="text-white">/api/billing/razorpay/order</code>{' '}
                    and verified via HMAC-SHA256 on <code className="text-white">/api/billing/razorpay/verify</code>.
                  </p>
                </div>
              </div>
            </div>

            <div className="pt-6 border-t border-[#261F3E] flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => {
                  setDocsOpen(false);
                  openRoute('overview');
                }}
                className="px-4 py-2 text-xs font-semibold bg-gradient-to-r from-[#EC4899] to-[#FBBF24] text-[#080710] rounded-full cursor-pointer"
              >
                {authenticated ? 'Open Console' : 'Sign Up & Launch'}
              </button>
              <button
                type="button"
                onClick={() => setDocsOpen(false)}
                className="px-4 py-2 text-xs text-[#A5A1B8] hover:text-white cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
