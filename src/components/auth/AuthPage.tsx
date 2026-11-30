import { useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  Github,
  Hexagon,
  Loader2,
  Lock,
  LogIn,
  Mail,
  Moon,
  Rocket,
  Sun,
  User,
  Zap,
} from 'lucide-react';
import type { UserSession } from '../../types/agentcloud';
import { authService } from '../../services/authService';
import { validateAuthForm } from '../../utils/agentLogic';
import { KlyraLogo } from '../Logo';
import { ServerStack3D } from '../KlyraVisuals';

interface AuthPageProps {
  initialMode?: 'signin' | 'signup';
  onBackToOverview: () => void;
  onAuthenticated: (session: UserSession) => Promise<void> | void;
}

export function AuthPage({
  initialMode = 'signin',
  onBackToOverview,
  onAuthenticated,
}: AuthPageProps) {
  const [mode, setMode] = useState<'signin' | 'signup' | 'forgot'>(initialMode);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [ambientWarm, setAmbientWarm] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [oauthNotice, setOauthNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [resetMessage, setResetMessage] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setServerError(null);
    setOauthNotice(null);

    const result = validateAuthForm(mode, email, password, fullName);
    if (!result.valid) {
      setErrors(result.errors);
      return;
    }
    setErrors({});
    setSubmitting(true);

    try {
      if (mode === 'forgot') {
        const msg = await authService.requestPasswordReset(email.trim());
        setResetMessage(msg);
      } else if (mode === 'signup') {
        const session = await authService.signUp({
          name: fullName.trim(),
          email: email.trim(),
          password,
        });
        await onAuthenticated(session);
      } else {
        const session = await authService.signIn({
          email: email.trim(),
          password,
        });
        await onAuthenticated(session);
      }
    } catch (err: unknown) {
      setServerError(err instanceof Error ? err.message : 'Authentication request failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleOAuthAttempt = (provider: 'GitHub' | 'Google') => {
    setServerError(null);
    setOauthNotice(
      `${provider} OAuth is not configured on this server. Register or sign in with your email and password above.`
    );
  };

  return (
    <div className="min-h-screen bg-[#07060D] text-white flex flex-col relative overflow-x-hidden">
      {/* Ambient Cosmic Background */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
        <div
          className={`absolute -top-24 -left-24 w-[520px] h-[420px] rounded-full blur-[130px] transition-colors duration-500 ${
            ambientWarm ? 'bg-[#EC4899]/22' : 'bg-[#7C3AED]/22'
          }`}
        />
        <div className="absolute bottom-[-80px] left-1/4 w-[540px] h-[340px] rounded-full bg-[#EC4899]/16 blur-[140px]" />
        <div className="absolute top-1/4 right-[-80px] w-[460px] h-[420px] rounded-full bg-[#8B5CF6]/18 blur-[130px]" />
      </div>

      {/* Top Header */}
      <header className="relative z-10 h-16 px-5 sm:px-8 flex items-center justify-between max-w-[1240px] w-full mx-auto">
        <button
          type="button"
          onClick={onBackToOverview}
          className="inline-flex items-center gap-2.5 hover:opacity-90 transition-opacity cursor-pointer"
        >
          <KlyraLogo size={28} />
          <span className="font-display font-bold text-xl tracking-tight text-white">Klyra</span>
        </button>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBackToOverview}
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm text-[#A5A1B8] hover:text-white transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Overview
          </button>
          <button
            type="button"
            onClick={() => setAmbientWarm((prev) => !prev)}
            aria-label="Toggle ambient glow theme"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-[#131022] border border-[#2B2344] text-xs text-[#D4CEE8] hover:text-white cursor-pointer"
          >
            <Sun className="w-3.5 h-3.5 text-[#FBBF24]" />
            <Moon className="w-3.5 h-3.5 text-[#A78BFA]" />
          </button>
        </div>
      </header>

      {/* Centered Desktop Split Layout */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-5 sm:px-8 py-6 lg:py-10">
        <div className="w-full max-w-[1160px] grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Left Hero & 3D Server Stack */}
          <div className="lg:col-span-6 space-y-6">
            <div>
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#19132E] border border-[#322658] text-xs font-medium text-[#D8B4FE] mb-5">
                <Rocket className="w-3.5 h-3.5 text-[#EC4899]" />
                <span>AI Agent Infrastructure</span>
              </div>

              <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight leading-[1.08] text-white">
                {mode === 'signup' ? 'Get Started with' : 'Welcome Back to'}
                <span className="block bg-gradient-to-r from-[#EC4899] via-[#A855F7] to-[#FBBF24] bg-clip-text text-transparent mt-1">
                  Klyra
                </span>
              </h1>

              <p className="text-sm sm:text-base text-[#A5A1B8] mt-4 max-w-md leading-relaxed">
                Deploy, orchestrate and scale next-generation AI agents with ease.
              </p>
            </div>

            <div className="space-y-4">
              <div className="flex items-start gap-3.5">
                <div className="w-9 h-9 rounded-[10px] bg-[#1D1633] border border-[#382A5E] flex items-center justify-center shrink-0">
                  <Zap className="w-4 h-4 text-[#FBBF24]" />
                </div>
                <div>
                  <div className="text-sm font-semibold text-white">Powerful Agent Runtime</div>
                  <div className="text-xs text-[#A5A1B8]">Run advanced AI agents at scale</div>
                </div>
              </div>

              <div className="flex items-start gap-3.5">
                <div className="w-9 h-9 rounded-[10px] bg-[#1D1633] border border-[#382A5E] flex items-center justify-center shrink-0">
                  <Hexagon className="w-4 h-4 text-[#FBBF24]" />
                </div>
                <div>
                  <div className="text-sm font-semibold text-white">One-Click Deployment</div>
                  <div className="text-xs text-[#A5A1B8]">Deploy with confidence</div>
                </div>
              </div>

              <div className="flex items-start gap-3.5">
                <div className="w-9 h-9 rounded-[10px] bg-[#1D1633] border border-[#382A5E] flex items-center justify-center shrink-0">
                  <BarChart3 className="w-4 h-4 text-[#EC4899]" />
                </div>
                <div>
                  <div className="text-sm font-semibold text-white">Real-Time Analytics</div>
                  <div className="text-xs text-[#A5A1B8]">Monitor and optimize performance</div>
                </div>
              </div>
            </div>

            <div className="pt-2 flex justify-center lg:justify-start">
              <ServerStack3D className="w-72 h-56" />
            </div>
          </div>

          {/* Right Glowing Border Auth Card */}
          <div className="lg:col-span-6">
            <div className="max-w-[490px] mx-auto rounded-[22px] p-[1.5px] bg-gradient-to-b from-[#8B5CF6]/75 via-[#3B2667]/55 to-[#EC4899]/75 shadow-[0_24px_70px_rgba(124,58,237,0.28)]">
              <div className="bg-[#0D0B18]/95 rounded-[21px] p-6 sm:p-8">
                {mode === 'forgot' && (
                  <button
                    type="button"
                    onClick={() => {
                      setMode('signin');
                      setResetMessage(null);
                      setErrors({});
                      setServerError(null);
                    }}
                    className="inline-flex items-center gap-1.5 text-xs text-[#C084FC] hover:underline mb-4 cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    Back to Sign In
                  </button>
                )}

                {/* Centered Brand Mark */}
                <div className="text-center mb-6">
                  <div className="inline-flex items-center justify-center gap-2.5 mb-2">
                    <KlyraLogo size={32} />
                    <span className="font-display font-bold text-2xl text-white">Klyra</span>
                  </div>
                  <h2 className="text-sm sm:text-base font-medium text-[#D6D1EA]">
                    {mode === 'signin'
                      ? 'Sign in to your account'
                      : mode === 'signup'
                      ? 'Create your production account'
                      : 'Reset your workspace password'}
                  </h2>
                </div>

                {serverError && (
                  <div className="mb-4 bg-[#160D17] border border-[#F87171]/45 rounded-[10px] p-3 flex items-start gap-2 text-xs text-[#F87171]">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{serverError}</span>
                  </div>
                )}

                {oauthNotice && (
                  <div className="mb-4 bg-[#141022] border border-[#FBBF24]/40 rounded-[10px] p-3 text-xs text-[#FBBF24]">
                    {oauthNotice}
                  </div>
                )}

                {resetMessage ? (
                  <div className="bg-[#0D1714] border border-[#34D399]/40 rounded-[12px] p-4 flex items-start gap-3 mb-5">
                    <CheckCircle2 className="w-5 h-5 text-[#34D399] shrink-0 mt-0.5" />
                    <div>
                      <div className="text-sm font-medium text-white">
                        Recovery request submitted
                      </div>
                      <p className="text-xs text-[#A5A1B8] mt-1">{resetMessage}</p>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                    {mode === 'signup' && (
                      <div>
                        <label htmlFor="auth-name" className="sr-only">
                          Full Name or Organization
                        </label>
                        <div className="relative">
                          <User className="w-4 h-4 text-[#8E89A6] absolute left-3.5 top-1/2 -translate-y-1/2" />
                          <input
                            id="auth-name"
                            type="text"
                            value={fullName}
                            onChange={(e) => setFullName(e.target.value)}
                            placeholder="Enter your full name"
                            className="w-full pl-10 pr-4 py-3 text-sm bg-[#131022] border border-[#2C2447] focus:border-[#EC4899] rounded-[11px] text-white placeholder:text-[#7D7896] focus:outline-none transition-colors"
                          />
                        </div>
                        {errors.fullName && (
                          <p className="text-xs text-[#F87171] mt-1">{errors.fullName}</p>
                        )}
                      </div>
                    )}

                    <div>
                      <label htmlFor="auth-email" className="sr-only">
                        Developer Email
                      </label>
                      <div className="relative">
                        <Mail className="w-4 h-4 text-[#8E89A6] absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          id="auth-email"
                          type="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="Enter your email address"
                          className="w-full pl-10 pr-4 py-3 text-sm bg-[#131022] border border-[#2C2447] focus:border-[#EC4899] rounded-[11px] text-white placeholder:text-[#7D7896] focus:outline-none transition-colors"
                        />
                      </div>
                      {errors.email && (
                        <p className="text-xs text-[#F87171] mt-1">{errors.email}</p>
                      )}
                    </div>

                    {mode !== 'forgot' && (
                      <div>
                        <label htmlFor="auth-password" className="sr-only">
                          Password
                        </label>
                        <div className="relative">
                          <Lock className="w-4 h-4 text-[#8E89A6] absolute left-3.5 top-1/2 -translate-y-1/2" />
                          <input
                            id="auth-password"
                            type={showPassword ? 'text' : 'password'}
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="Enter your password"
                            className="w-full pl-10 pr-10 py-3 text-sm bg-[#131022] border border-[#2C2447] focus:border-[#EC4899] rounded-[11px] text-white placeholder:text-[#7D7896] focus:outline-none transition-colors"
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword((prev) => !prev)}
                            aria-label={showPassword ? 'Hide password' : 'Show password'}
                            className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#8E89A6] hover:text-white cursor-pointer"
                          >
                            {showPassword ? (
                              <EyeOff className="w-4 h-4" />
                            ) : (
                              <Eye className="w-4 h-4" />
                            )}
                          </button>
                        </div>
                        {errors.password && (
                          <p className="text-xs text-[#F87171] mt-1">{errors.password}</p>
                        )}
                      </div>
                    )}

                    {mode === 'signin' && (
                      <div className="flex items-center justify-between text-xs pt-0.5">
                        <button
                          type="button"
                          onClick={() => setRememberMe((prev) => !prev)}
                          className="inline-flex items-center gap-2 text-[#C8C2DF] cursor-pointer"
                        >
                          <span
                            className={`w-4 h-4 rounded-[4px] flex items-center justify-center border transition-colors ${
                              rememberMe
                                ? 'bg-[#7C3AED] border-[#8B5CF6] text-white'
                                : 'bg-[#131022] border-[#332954]'
                            }`}
                          >
                            {rememberMe && <Check className="w-3 h-3 stroke-[3]" />}
                          </span>
                          <span>Remember me</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setMode('forgot');
                            setErrors({});
                            setServerError(null);
                          }}
                          className="text-[#A78BFA] hover:text-[#EC4899] hover:underline cursor-pointer"
                        >
                          Forgot Password?
                        </button>
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full py-3 px-4 text-sm font-semibold bg-gradient-to-r from-[#8B5CF6] via-[#EC4899] to-[#FBBF24] hover:brightness-110 disabled:opacity-60 text-[#080710] rounded-[11px] shadow-[0_8px_28px_rgba(236,72,153,0.3)] transition-all flex items-center justify-center gap-2 cursor-pointer"
                    >
                      {submitting ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <LogIn className="w-4 h-4" />
                      )}
                      {mode === 'signin'
                        ? 'Sign In'
                        : mode === 'signup'
                        ? 'Create Account'
                        : 'Send Recovery Link'}
                    </button>
                  </form>
                )}

                {mode !== 'forgot' && (
                  <>
                    <div className="flex items-center gap-3 my-5">
                      <div className="h-px flex-1 bg-[#261F3E]" />
                      <span className="text-xs text-[#8E89A6] shrink-0">or continue with</span>
                      <div className="h-px flex-1 bg-[#261F3E]" />
                    </div>

                    <div className="space-y-2.5">
                      <button
                        type="button"
                        onClick={() => handleOAuthAttempt('GitHub')}
                        className="w-full flex items-center justify-center gap-2.5 py-2.5 px-4 text-sm font-medium bg-[#131022] hover:bg-[#1B1630] border border-[#2C2447] rounded-[11px] text-white transition-colors cursor-pointer"
                      >
                        <Github className="w-4 h-4" />
                        Continue with GitHub
                      </button>

                      <button
                        type="button"
                        onClick={() => handleOAuthAttempt('Google')}
                        className="w-full flex items-center justify-center gap-2.5 py-2.5 px-4 text-sm font-medium bg-[#131022] hover:bg-[#1B1630] border border-[#2C2447] rounded-[11px] text-white transition-colors cursor-pointer"
                      >
                        <span className="font-display font-bold text-sm bg-gradient-to-r from-[#EA4335] via-[#FBBC05] to-[#34A853] bg-clip-text text-transparent">
                          G
                        </span>
                        Continue with Google
                      </button>
                    </div>
                  </>
                )}

                <div className="mt-5 text-center text-xs text-[#A5A1B8]">
                  {mode === 'signin' ? (
                    <>
                      Don&apos;t have an account?{' '}
                      <button
                        type="button"
                        onClick={() => {
                          setMode('signup');
                          setErrors({});
                          setServerError(null);
                        }}
                        className="inline-flex items-center gap-1 font-medium text-[#EC4899] hover:underline cursor-pointer"
                      >
                        Register Now
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    </>
                  ) : (
                    <>
                      Already have an account?{' '}
                      <button
                        type="button"
                        onClick={() => {
                          setMode('signin');
                          setResetMessage(null);
                          setErrors({});
                          setServerError(null);
                        }}
                        className="inline-flex items-center gap-1 font-medium text-[#EC4899] hover:underline cursor-pointer"
                      >
                        Sign In
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
