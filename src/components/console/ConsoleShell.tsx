import { useEffect, useState, type ReactNode } from 'react';
import {
  ArrowRight,
  Bell,
  ChevronDown,
  ChevronRight,
  Cpu,
  CreditCard,
  Database,
  FileText,
  Home,
  Layers,
  LogOut,
  Menu,
  Play,
  Rocket,
  Search,
  Server,
  Settings,
  Sun,
  X,
} from 'lucide-react';
import type {
  Agent,
  ConsoleRoute,
  ExecutionLog,
  UserSession,
  WorkspaceId,
} from '../../types/agentcloud';
import { agentService, type HealthTelemetry } from '../../services/agentService';
import { appConfig } from '../../services/config';
import { KlyraLogo } from '../Logo';
import { HoloCube3D } from '../KlyraVisuals';

interface ConsoleShellProps {
  workspaceId: WorkspaceId;
  route: ConsoleRoute;
  onNavigate: (route: ConsoleRoute) => void;
  session: UserSession;
  onSignOut: () => void;
  onGoLanding: () => void;
  computeCreditsUsed: number;
  computeCreditsLimit: number;
  agents: Agent[];
  logs: ExecutionLog[];
  onRunAgentShortcut: (agentId: string) => void;
  children: ReactNode;
}

const NAV_ITEMS: Array<{
  key: string;
  route: ConsoleRoute;
  label: string;
  icon: typeof Home;
}> = [
  { key: 'overview', route: 'overview', label: 'Home', icon: Home },
  { key: 'registry', route: 'registry', label: 'Agent Registry', icon: Layers },
  { key: 'deploy', route: 'deploy', label: 'Deploy Studio', icon: Rocket },
  { key: 'playground', route: 'playground', label: 'Playground', icon: Play },
  { key: 'observability', route: 'observability', label: 'Logs', icon: FileText },
  { key: 'network', route: 'network', label: 'Memory', icon: Database },
  { key: 'settings', route: 'billing', label: 'Settings', icon: Settings },
  { key: 'billing', route: 'billing', label: 'Billing', icon: CreditCard },
];

export function ConsoleShell({
  workspaceId,
  route,
  onNavigate,
  session,
  onSignOut,
  onGoLanding,
  computeCreditsUsed,
  computeCreditsLimit,
  agents,
  logs,
  onRunAgentShortcut,
  children,
}: ConsoleShellProps) {
  const [activeNavKey, setActiveNavKey] = useState<string>(route);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [runtimePopoverOpen, setRuntimePopoverOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [telemetry, setTelemetry] = useState<HealthTelemetry | null>(null);
  const [telemetryError, setTelemetryError] = useState<string | null>(null);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [cmdQuery, setCmdQuery] = useState('');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [ambientWarm, setAmbientWarm] = useState(false);

  useEffect(() => {
    if (route !== 'billing') {
      setActiveNavKey(route);
    } else if (activeNavKey !== 'settings' && activeNavKey !== 'billing') {
      setActiveNavKey('billing');
    }
  }, [route, activeNavKey]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        setCmdOpen(false);
        setProfileMenuOpen(false);
        setRuntimePopoverOpen(false);
        setNotifOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleToggleRuntimePopover = async () => {
    const next = !runtimePopoverOpen;
    setRuntimePopoverOpen(next);
    setNotifOpen(false);
    setProfileMenuOpen(false);
    if (next) {
      try {
        setTelemetryError(null);
        const data = await agentService.fetchHealthTelemetry();
        setTelemetry(data);
      } catch (err: unknown) {
        setTelemetryError(err instanceof Error ? err.message : 'Unable to reach /api/health');
      }
    }
  };

  const creditPct = Math.min(
    100,
    Math.round((computeCreditsUsed / Math.max(1, computeCreditsLimit)) * 100)
  );

  const q = cmdQuery.trim().toLowerCase();
  const matchingRoutes = NAV_ITEMS.filter((item) => item.label.toLowerCase().includes(q));
  const matchingAgents = agents
    .filter((a) => a.id.toLowerCase().includes(q) || a.name.toLowerCase().includes(q))
    .slice(0, 4);
  const matchingLogs = logs
    .filter((l) => l.id.toLowerCase().includes(q) || l.agentId.toLowerCase().includes(q))
    .slice(0, 3);

  const sidebarContent = (
    <div className="h-full flex flex-col justify-between bg-[#0B0915] border-r border-[#211B36]">
      <div>
        <div className="px-4 h-16 flex items-center justify-between border-b border-[#211B36]/80">
          <button
            type="button"
            onClick={onGoLanding}
            className="flex items-center gap-2.5 text-left hover:opacity-90 cursor-pointer"
          >
            <KlyraLogo size={26} />
            <span className="font-display font-bold text-lg tracking-tight text-white">Klyra</span>
          </button>
          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            aria-label="Close navigation menu"
            className="lg:hidden p-1 text-[#A5A1B8] hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav className="p-3 space-y-1" aria-label="Console navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeNavKey === item.key && route === item.route;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => {
                  setActiveNavKey(item.key);
                  onNavigate(item.route);
                  setMobileNavOpen(false);
                }}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-xs sm:text-sm rounded-[10px] transition-all whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-gradient-to-r from-[#7C3AED] to-[#6366F1] text-white font-medium shadow-[0_6px_20px_rgba(124,58,237,0.4)]'
                    : 'text-[#A5A1B8] hover:text-white hover:bg-[#151126]'
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${active ? 'text-white' : 'text-[#8E89A6]'}`}
                />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Bottom Upgrade to Pro Card + Theme Control */}
      <div className="p-3.5 space-y-3">
        <div className="rounded-[16px] p-[1px] bg-gradient-to-b from-[#8B5CF6]/65 via-[#3B2667]/50 to-[#EC4899]/55">
          <div className="bg-[#120E21] rounded-[15px] p-4 text-center">
            <div className="flex justify-center mb-2">
              <HoloCube3D className="w-12 h-12 drop-shadow-[0_0_16px_rgba(236,72,153,0.45)]" />
            </div>
            <div className="font-display text-sm font-semibold text-white">Upgrade to Pro</div>
            <p className="text-[11px] text-[#A5A1B8] mt-1 leading-snug">
              Unlock more power for your AI agents.
            </p>
            <div className="mt-2.5 mb-3 text-[10px] font-mono text-[#A5A1B8] tabular-nums">
              {computeCreditsUsed.toLocaleString()} / {computeCreditsLimit.toLocaleString()} credits ({creditPct}%)
            </div>
            <button
              type="button"
              onClick={() => {
                setActiveNavKey('billing');
                onNavigate('billing');
                setMobileNavOpen(false);
              }}
              className="w-full py-2 px-3 text-xs font-semibold bg-gradient-to-r from-[#EC4899] via-[#F43F5E] to-[#FBBF24] hover:brightness-110 text-[#080710] rounded-full inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer"
            >
              <span>Upgrade Plan</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between px-2 pt-1">
          <button
            type="button"
            onClick={() => setAmbientWarm((prev) => !prev)}
            aria-label="Toggle console ambient accent"
            className="flex items-center gap-2 text-[#A5A1B8] hover:text-white cursor-pointer"
          >
            <Sun className="w-4 h-4 text-[#C4B5FD]" />
            <div className="w-9 h-5 rounded-full bg-[#1C1633] border border-[#322759] p-0.5 flex items-center">
              <span
                className={`w-3.5 h-3.5 rounded-full bg-[#8B5CF6] transition-transform ${
                  ambientWarm ? 'translate-x-4 bg-[#EC4899]' : 'translate-x-0'
                }`}
              />
            </div>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('billing')}
            aria-label="Workspace settings"
            className="text-[#8E89A6] hover:text-white cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#07060D] text-white flex relative overflow-x-hidden">
      <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
        <div
          className={`absolute -top-24 right-1/4 w-[520px] h-[340px] rounded-full blur-[130px] transition-colors duration-500 ${
            ambientWarm ? 'bg-[#EC4899]/16' : 'bg-[#7C3AED]/16'
          }`}
        />
      </div>

      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-[240px] shrink-0 sticky top-0 h-screen z-20">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-[248px] h-full">{sidebarContent}</div>
          <button
            type="button"
            aria-label="Close navigation backdrop"
            onClick={() => setMobileNavOpen(false)}
            className="flex-1 bg-black/65"
          />
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col relative z-10">
        <header className="h-16 border-b border-[#211B36] bg-[#0B0915]/90 backdrop-blur-md px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-1.5 rounded-lg text-[#A5A1B8] hover:text-white hover:bg-[#17122B] cursor-pointer"
            >
              <Menu className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setCmdOpen(true)}
              className="flex items-center justify-between gap-2 sm:gap-3 w-full max-w-md min-w-0 overflow-hidden px-3 sm:px-3.5 py-2 text-xs text-[#9E99B5] hover:text-white bg-[#131022] border border-[#292244] hover:border-[#49377B] rounded-[11px] transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2 min-w-0">
                <Search className="w-3.5 h-3.5 shrink-0 text-[#8E89A6]" />
                <span className="truncate">Search agents, deployments...</span>
              </span>
              <span className="hidden sm:inline font-mono text-[11px] text-[#7D7896] shrink-0">
                (⌘ + K)
              </span>
            </button>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            {/* System Online Popover */}
            <div className="relative">
              <button
                type="button"
                onClick={handleToggleRuntimePopover}
                aria-expanded={runtimePopoverOpen}
                className="flex items-center gap-2 px-3 py-1.5 text-xs font-medium bg-[#11191D] hover:bg-[#152226] border border-[#1E3B35] rounded-full text-[#34D399] transition-colors whitespace-nowrap cursor-pointer"
              >
                <span className="w-2 h-2 rounded-full bg-[#34D399] shadow-[0_0_8px_#34D399]" />
                <span className="hidden sm:inline">System Online</span>
              </button>

              {runtimePopoverOpen && (
                <div className="absolute right-0 mt-2 w-80 bg-[#120E21] border border-[#2F254E] rounded-[14px] p-4 shadow-2xl z-40">
                  <div className="flex items-center justify-between pb-2.5 mb-3 border-b border-[#241D3D]">
                    <span className="text-xs font-semibold text-white flex items-center gap-2">
                      <Server className="w-3.5 h-3.5 text-[#EC4899]" />
                      Live /api/health Probe
                    </span>
                    <span className="text-[11px] font-mono text-[#34D399]">
                      {telemetry ? `${telemetry.pingMs}ms` : '...'}
                    </span>
                  </div>
                  {telemetryError ? (
                    <div className="text-xs text-[#F87171]">{telemetryError}</div>
                  ) : telemetry ? (
                    <div className="space-y-2 text-xs font-mono">
                      <div className="flex items-center justify-between">
                        <span className="text-[#A5A1B8]">Runtime Build</span>
                        <span className="text-white">{telemetry.runtime}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-[#A5A1B8]">GEMINI_API_KEY</span>
                        <span
                          className={
                            telemetry.geminiConfigured ? 'text-[#34D399]' : 'text-[#FBBF24]'
                          }
                        >
                          {telemetry.geminiConfigured ? 'Configured' : 'Not Set'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-[#A5A1B8]">Persisted Agents</span>
                        <span className="text-white tabular-nums">
                          {telemetry.persistedAgents}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-[#A5A1B8]">Persisted Logs</span>
                        <span className="text-white tabular-nums">
                          {telemetry.persistedExecutions}
                        </span>
                      </div>
                      <div className="flex items-center justify-between pt-2 border-t border-[#241D3D]">
                        <span className="text-[#A5A1B8]">Razorpay Key ID</span>
                        <span
                          className={
                            appConfig.isRazorpayConfigured ? 'text-[#34D399]' : 'text-[#FBBF24]'
                          }
                        >
                          {appConfig.isRazorpayConfigured ? 'Configured' : 'Not Set'}
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="text-xs font-mono text-[#A5A1B8]">
                      Probing backend server...
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Notification Bell */}
            <div className="relative">
              <button
                type="button"
                aria-label="Recent notifications"
                onClick={() => {
                  setNotifOpen((prev) => !prev);
                  setRuntimePopoverOpen(false);
                  setProfileMenuOpen(false);
                }}
                className="relative p-2 rounded-full bg-[#131022] border border-[#292244] text-[#D4CEE8] hover:text-white transition-colors cursor-pointer"
              >
                <Bell className="w-4 h-4" />
                {logs.length > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#EC4899] text-[10px] font-bold text-white flex items-center justify-center">
                    {Math.min(9, logs.length)}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-72 bg-[#120E21] border border-[#2F254E] rounded-[14px] p-3 shadow-2xl z-40">
                  <div className="text-xs font-semibold text-white pb-2 mb-2 border-b border-[#241D3D] flex items-center justify-between">
                    <span>Recent Activity</span>
                    <span className="font-mono text-[10px] text-[#34D399]">{workspaceId}</span>
                  </div>
                  <div className="space-y-2 max-h-56 overflow-y-auto">
                    {logs.length === 0 ? (
                      <div className="py-4 text-center text-xs text-[#A5A1B8]">
                        No execution logs recorded yet.
                      </div>
                    ) : (
                      logs.slice(0, 4).map((l) => (
                        <button
                          key={l.id}
                          type="button"
                          onClick={() => {
                            setNotifOpen(false);
                            onNavigate('observability');
                          }}
                          className="w-full text-left p-2 rounded-[8px] hover:bg-[#1B1630] text-xs cursor-pointer"
                        >
                          <div className="flex items-center justify-between font-mono">
                            <span className="text-white truncate">{l.agentName}</span>
                            <span className={l.statusCode === 200 ? 'text-[#34D399]' : 'text-[#FBBF24]'}>
                              {l.statusCode}
                            </span>
                          </div>
                          <div className="text-[10px] text-[#A5A1B8] font-mono mt-0.5">
                            {l.id} · {l.latencyMs}ms · {l.timestamp}
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* User Profile Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileMenuOpen((prev) => !prev);
                  setRuntimePopoverOpen(false);
                  setNotifOpen(false);
                }}
                className="flex items-center gap-2 pl-1.5 pr-2.5 py-1 rounded-full bg-[#131022] hover:bg-[#1A1530] border border-[#292244] transition-colors cursor-pointer"
              >
                <div className="w-7 h-7 rounded-full bg-gradient-to-tr from-[#EC4899] to-[#8B5CF6] flex items-center justify-center text-[11px] font-bold text-white shrink-0">
                  {session.avatarInitials}
                </div>
                <span className="hidden sm:inline text-xs font-medium text-white truncate max-w-[110px]">
                  {session.name || 'Developer'}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-[#A5A1B8]" />
              </button>

              {profileMenuOpen && (
                <div className="absolute right-0 mt-2 w-60 bg-[#120E21] border border-[#2F254E] rounded-[14px] p-2 shadow-2xl z-40 space-y-1">
                  <div className="px-2.5 py-1.5 border-b border-[#241D3D]">
                    <div className="text-xs font-medium text-white truncate">{session.name}</div>
                    <div className="text-[11px] text-[#A5A1B8] truncate">{session.email}</div>
                  </div>
                  <div className="px-2 pt-1 text-[10px] font-mono text-[#8E89A6]">Workspace</div>
                  <div className="flex items-center justify-between px-2.5 py-1.5 text-xs rounded-[8px] bg-[#1D1736] text-white">
                    <span className="font-mono">{workspaceId}</span>
                    <span className="text-[10px] text-[#34D399]">Active</span>
                  </div>
                  <div className="pt-1 border-t border-[#241D3D]">
                    <button
                      type="button"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        onNavigate('billing');
                      }}
                      className="w-full text-left px-2.5 py-1.5 text-xs text-[#C7C2DA] hover:text-white hover:bg-[#19132E] rounded-[8px] cursor-pointer"
                    >
                      Settings & API Keys
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        onSignOut();
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-1.5 text-xs text-[#F87171] hover:bg-[#1E121B] rounded-[8px] cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      Sign Out
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">{children}</main>
      </div>

      {/* Global Command Search Modal (Cmd+K) */}
      {cmdOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-start justify-center pt-20 px-4"
          role="dialog"
          aria-modal="true"
          aria-label="Global Command Palette"
        >
          <div className="w-full max-w-xl bg-[#0E0B1A] border border-[#2F254E] rounded-[16px] overflow-hidden shadow-2xl">
            <div className="flex items-center gap-3 px-4 py-3 border-b border-[#211B36]">
              <Search className="w-4 h-4 text-[#A5A1B8]" />
              <input
                type="text"
                autoFocus
                value={cmdQuery}
                onChange={(e) => setCmdQuery(e.target.value)}
                placeholder="Jump to page, agent ID (klyra_...), or execution ID (ex_...)..."
                className="flex-1 bg-transparent text-sm text-white placeholder:text-[#6E6985] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setCmdOpen(false)}
                className="text-xs font-mono text-[#A5A1B8] hover:text-white px-2 py-1 rounded bg-[#161229] cursor-pointer"
              >
                ESC
              </button>
            </div>

            <div className="max-h-96 overflow-y-auto p-3 space-y-4">
              {matchingRoutes.length > 0 && (
                <div>
                  <div className="px-2 pb-1.5 text-[11px] font-mono text-[#A5A1B8]">
                    Console Views
                  </div>
                  <div className="space-y-1">
                    {matchingRoutes.map((item) => {
                      const Icon = item.icon;
                      return (
                        <button
                          key={item.key}
                          type="button"
                          onClick={() => {
                            setActiveNavKey(item.key);
                            onNavigate(item.route);
                            setCmdOpen(false);
                            setCmdQuery('');
                          }}
                          className="w-full flex items-center justify-between px-3 py-2 text-sm text-white hover:bg-[#19142E] rounded-[8px] cursor-pointer"
                        >
                          <span className="flex items-center gap-2.5">
                            <Icon className="w-4 h-4 text-[#8B5CF6]" />
                            {item.label}
                          </span>
                          <span className="text-xs font-mono text-[#A5A1B8]">Navigate</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {matchingAgents.length > 0 && (
                <div>
                  <div className="px-2 pb-1.5 text-[11px] font-mono text-[#A5A1B8]">
                    Registered Agents
                  </div>
                  <div className="space-y-1">
                    {matchingAgents.map((agent) => (
                      <button
                        key={agent.id}
                        type="button"
                        onClick={() => {
                          onRunAgentShortcut(agent.id);
                          setCmdOpen(false);
                          setCmdQuery('');
                        }}
                        className="w-full flex items-center justify-between px-3 py-2 text-sm text-white hover:bg-[#19142E] rounded-[8px] cursor-pointer"
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <Cpu className="w-4 h-4 text-[#34D399] shrink-0" />
                          <span className="truncate">{agent.name}</span>
                          <span className="font-mono text-xs text-[#A5A1B8] shrink-0">
                            {agent.id}
                          </span>
                        </span>
                        <span className="text-xs font-mono text-[#EC4899] shrink-0">
                          Run in Playground
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {matchingLogs.length > 0 && (
                <div>
                  <div className="px-2 pb-1.5 text-[11px] font-mono text-[#A5A1B8]">
                    Recent Executions
                  </div>
                  <div className="space-y-1">
                    {matchingLogs.map((log) => (
                      <button
                        key={log.id}
                        type="button"
                        onClick={() => {
                          onNavigate('observability');
                          setCmdOpen(false);
                          setCmdQuery('');
                        }}
                        className="w-full flex items-center justify-between px-3 py-2 text-sm text-white hover:bg-[#19142E] rounded-[8px] cursor-pointer"
                      >
                        <span className="flex items-center gap-2.5 font-mono text-xs">
                          <span
                            className={
                              log.statusCode === 200
                                ? 'text-[#34D399]'
                                : log.statusCode === 429
                                ? 'text-[#FBBF24]'
                                : 'text-[#F87171]'
                            }
                          >
                            {log.statusCode}
                          </span>
                          <span>{log.id}</span>
                          <span className="text-[#A5A1B8]">{log.agentId}</span>
                        </span>
                        <span className="text-xs font-mono text-[#A5A1B8]">{log.latencyMs}ms</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {matchingRoutes.length === 0 &&
                matchingAgents.length === 0 &&
                matchingLogs.length === 0 && (
                  <div className="py-8 text-center text-sm text-[#A5A1B8]">
                    No console routes, agents, or executions matched &quot;{cmdQuery}&quot;.
                  </div>
                )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
