import { validateClientEnv, type EnvValidationEntry } from '../utils/agentLogic';

function defaultRuntimeEndpoint(): string {
  if (typeof window !== 'undefined' && window.location?.origin) {
    return `${window.location.origin}/api/v1`;
  }
  return '/api/v1';
}

export const appConfig = {
  apiBaseUrl: (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/+$/, '') || '',
  runtimeEndpoint:
    (import.meta.env.VITE_RUNTIME_ENDPOINT as string | undefined)?.replace(/\/+$/, '') ||
    defaultRuntimeEndpoint(),
  defaultModel: (import.meta.env.VITE_DEFAULT_MODEL as string | undefined) || 'gemini-4-hydrogen',
  supabaseUrl: (import.meta.env.VITE_SUPABASE_URL as string | undefined) || '',
  supabaseAnonKey: (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined) || '',
  razorpayKeyId: (import.meta.env.VITE_RAZORPAY_KEY_ID as string | undefined)?.trim() || '',

  get isSupabaseConfigured(): boolean {
    return Boolean(this.supabaseUrl && this.supabaseAnonKey);
  },

  get isRazorpayConfigured(): boolean {
    return Boolean(this.razorpayKeyId);
  },

  getEnvDiagnostics(): EnvValidationEntry[] {
    return validateClientEnv({
      apiBaseUrl: this.apiBaseUrl,
      runtimeEndpoint: this.runtimeEndpoint,
      defaultModel: this.defaultModel,
      supabaseUrl: this.supabaseUrl,
      supabaseAnonKey: this.supabaseAnonKey,
      razorpayKeyId: this.razorpayKeyId,
    });
  },
};
