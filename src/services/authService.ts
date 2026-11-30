import type { UserSession } from '../types/agentcloud';
import { appConfig } from './config';

// Bearer session token is kept strictly in memory (never written to localStorage/sessionStorage).
let memoryBearerToken: string | null = null;

interface AuthApiResponse {
  token: string;
  user: {
    id: string;
    name: string;
    email: string;
    role: string;
  };
  error?: string;
}

function toInitials(name: string): string {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0].toUpperCase())
      .join('') || 'KL'
  );
}

export const authService = {
  getToken(): string | null {
    return memoryBearerToken;
  },

  clearToken(): void {
    memoryBearerToken = null;
  },

  getAuthHeaders(): Record<string, string> {
    if (!memoryBearerToken) return {};
    return { Authorization: `Bearer ${memoryBearerToken}` };
  },

  async signUp(payload: {
    name: string;
    email: string;
    password: string;
  }): Promise<UserSession> {
    const res = await fetch(`${appConfig.apiBaseUrl}/api/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = (await res.json().catch(() => ({}))) as AuthApiResponse;
    if (!res.ok) {
      throw new Error(data.error || `Registration failed (${res.status})`);
    }
    memoryBearerToken = data.token;
    return {
      id: data.user.id,
      authenticated: true,
      name: data.user.name,
      email: data.user.email,
      role: data.user.role,
      avatarInitials: toInitials(data.user.name),
    };
  },

  async signIn(payload: { email: string; password: string }): Promise<UserSession> {
    const res = await fetch(`${appConfig.apiBaseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = (await res.json().catch(() => ({}))) as AuthApiResponse;
    if (!res.ok) {
      throw new Error(data.error || `Sign in failed (${res.status})`);
    }
    memoryBearerToken = data.token;
    return {
      id: data.user.id,
      authenticated: true,
      name: data.user.name,
      email: data.user.email,
      role: data.user.role,
      avatarInitials: toInitials(data.user.name),
    };
  },

  async requestPasswordReset(email: string): Promise<string> {
    const res = await fetch(`${appConfig.apiBaseUrl}/api/auth/reset`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    });
    const data = (await res.json().catch(() => ({}))) as { message?: string; error?: string };
    if (!res.ok) {
      throw new Error(data.error || `Password reset failed (${res.status})`);
    }
    return data.message || 'Recovery instructions queued.';
  },

  signOut(): UserSession {
    memoryBearerToken = null;
    return {
      authenticated: false,
      name: '',
      email: '',
      role: '',
      avatarInitials: 'KL',
    };
  },
};
