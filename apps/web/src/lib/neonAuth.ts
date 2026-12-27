import { env, isNeonAuthConfigured } from './env';

export interface AuthUser {
  id: string;
  email: string;
  name?: string | null;
  emailVerified?: boolean;
  image?: string | null;
}

export interface AuthSession {
  id: string;
  userId: string;
  expiresAt?: string;
  token?: string;
  user: AuthUser;
}

export interface AuthError {
  message: string;
  code?: string;
  status?: number;
}

export interface AuthResult<T = unknown> {
  data: T | null;
  error: AuthError | null;
}

interface CachedToken {
  token: string;
  expiresAtMs: number;
}

let cachedJwt: CachedToken | null = null;
const authListeners = new Set<(session: AuthSession | null) => void>();

export function subscribeAuthState(listener: (session: AuthSession | null) => void): () => void {
  authListeners.add(listener);
  return () => {
    authListeners.delete(listener);
  };
}

function notifyAuthState(session: AuthSession | null): void {
  for (const listener of authListeners) {
    listener(session);
  }
}

export function clearCachedToken(): void {
  cachedJwt = null;
}

function decodeJwtExpiryMs(token: string): number | null {
  try {
    const parts = token.split('.');
    const payloadPart = parts[1];
    if (parts.length !== 3 || !payloadPart) return null;
    const base64 = payloadPart.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
    const payload = JSON.parse(atob(padded)) as { exp?: unknown };
    return typeof payload.exp === 'number' ? payload.exp * 1000 : null;
  } catch {
    return null;
  }
}

async function authFetch<T>(
  path: string,
  options: { method?: 'GET' | 'POST'; body?: unknown } = {},
): Promise<AuthResult<T>> {
  if (!isNeonAuthConfigured) {
    return {
      data: null,
      error: { message: authNotConfiguredMessage(), code: 'AUTH_NOT_CONFIGURED' },
    };
  }

  let response: Response;
  try {
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (options.body !== undefined) {
      headers['Content-Type'] = 'application/json';
    }
    response = await fetch(`${env.neonAuthUrl}${path}`, {
      method: options.method ?? 'GET',
      headers,
      credentials: 'include',
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
  } catch (error) {
    return {
      data: null,
      error: {
        message: error instanceof Error ? error.message : 'Failed to fetch authentication service.',
        code: 'NETWORK_ERROR',
      },
    };
  }

  const text = await response.text();
  let payload: unknown = null;
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = null;
    }
  }

  if (!response.ok) {
    const record = payload as { message?: string; error?: string | { message?: string; code?: string }; code?: string } | null;
    const nestedError = typeof record?.error === 'object' && record.error !== null ? record.error : null;
    const message =
      nestedError?.message ??
      (typeof record?.error === 'string' ? record.error : undefined) ??
      record?.message ??
      `Authentication request failed (${response.status}).`;
    const code = nestedError?.code ?? record?.code;
    return {
      data: null,
      error: { message, code, status: response.status },
    };
  }

  return { data: payload as T, error: null };
}

function normalizeSessionPayload(payload: unknown): AuthSession | null {
  if (!payload || typeof payload !== 'object') return null;
  const record = payload as {
    user?: AuthUser | null;
    session?: { id?: string; userId?: string; expiresAt?: string; token?: string } | null;
  };
  if (!record.user || typeof record.user.id !== 'string' || typeof record.user.email !== 'string') {
    return null;
  }
  return {
    id: record.session?.id ?? record.user.id,
    userId: record.session?.userId ?? record.user.id,
    expiresAt: record.session?.expiresAt,
    token: record.session?.token,
    user: record.user,
  };
}

function consumeOAuthSessionVerifier(): string | null {
  if (typeof window === 'undefined') return null;
  const url = new URL(window.location.href);
  const verifier = url.searchParams.get('neon_auth_session_verifier');
  if (!verifier) return null;
  url.searchParams.delete('neon_auth_session_verifier');
  const nextUrl = `${url.pathname}${url.search}${url.hash}`;
  try {
    window.history.replaceState(window.history.state, '', nextUrl);
  } catch {
    // Ignore history API errors in restricted environments.
  }
  return verifier;
}

export const neonAuth = {
  async getSession(): Promise<AuthSession | null> {
    if (!isNeonAuthConfigured) return null;
    const verifier = consumeOAuthSessionVerifier();
    if (verifier) clearCachedToken();
    const path = verifier
      ? `/get-session?neon_auth_session_verifier=${encodeURIComponent(verifier)}`
      : '/get-session';
    const { data, error } = await authFetch<unknown>(path, { method: 'GET' });
    if (error || !data) return null;
    return normalizeSessionPayload(data);
  },

  async getAccessToken(): Promise<string | null> {
    if (!isNeonAuthConfigured) return null;
    const now = Date.now();
    if (cachedJwt && cachedJwt.expiresAtMs - 60_000 > now) {
      return cachedJwt.token;
    }
    const { data, error } = await authFetch<{ token?: string }>('/token', { method: 'GET' });
    if (error || !data?.token) {
      cachedJwt = null;
      return null;
    }
    const expMs = decodeJwtExpiryMs(data.token) ?? now + 5 * 60_000;
    cachedJwt = { token: data.token, expiresAtMs: expMs };
    return data.token;
  },

  async signInWithEmail(email: string, password: string): Promise<AuthResult<AuthSession>> {
    clearCachedToken();
    const { data, error } = await authFetch<unknown>('/sign-in/email', {
      method: 'POST',
      body: { email, password },
    });
    if (error) return { data: null, error };
    const session = normalizeSessionPayload(data) ?? (await neonAuth.getSession());
    notifyAuthState(session);
    return { data: session, error: null };
  },

  async signUpWithEmail(email: string, password: string, name?: string): Promise<AuthResult<AuthSession>> {
    clearCachedToken();
    const derivedName = name?.trim() || email.split('@')[0] || 'Student';
    const { data, error } = await authFetch<unknown>('/sign-up/email', {
      method: 'POST',
      body: { email, password, name: derivedName },
    });
    if (error) return { data: null, error };
    const session = normalizeSessionPayload(data) ?? (await neonAuth.getSession());
    notifyAuthState(session);
    return { data: session, error: null };
  },

  async signInWithGoogle(callbackURL: string): Promise<AuthResult<{ url?: string }>> {
    const { data, error } = await authFetch<{ url?: string; redirect?: boolean }>('/sign-in/social', {
      method: 'POST',
      body: { provider: 'google', callbackURL },
    });
    if (error) return { data: null, error };
    if (data?.url && typeof window !== 'undefined') {
      window.location.assign(data.url);
    }
    return { data, error: null };
  },

  async signOut(): Promise<void> {
    clearCachedToken();
    if (isNeonAuthConfigured) {
      await authFetch<unknown>('/sign-out', { method: 'POST', body: {} });
    }
    notifyAuthState(null);
  },

  async requestPasswordReset(email: string, redirectTo: string): Promise<AuthResult<unknown>> {
    return authFetch<unknown>('/request-password-reset', {
      method: 'POST',
      body: { email, redirectTo },
    });
  },

  async resetPassword(newPassword: string, token: string): Promise<AuthResult<unknown>> {
    return authFetch<unknown>('/reset-password', {
      method: 'POST',
      body: { newPassword, token },
    });
  },
};

export function authNotConfiguredMessage(): string {
  return 'Sign-in is not configured yet. Add VITE_NEON_AUTH_URL to apps/web/.env, or continue in Guest Mode.';
}
