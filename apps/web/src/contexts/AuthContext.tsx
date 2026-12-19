import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { GUEST_MODE_KEY } from '@pocket-roast/shared';
import { isSupabaseConfigured } from '../lib/env';
import { supabase } from '../lib/supabase';

export interface AuthContextValue {
  user: User | null;
  session: Session | null;
  loading: boolean;
  configured: boolean;
  guestMode: boolean;
  continueAsGuest: () => void;
  exitGuestMode: () => void;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function readGuestFlag(): boolean {
  try {
    return typeof window !== 'undefined' && window.localStorage.getItem(GUEST_MODE_KEY) === '1';
  } catch {
    return false;
  }
}

function writeGuestFlag(enabled: boolean): void {
  try {
    if (typeof window === 'undefined') return;
    if (enabled) window.localStorage.setItem(GUEST_MODE_KEY, '1');
    else window.localStorage.removeItem(GUEST_MODE_KEY);
  } catch {
    // Storage can be blocked; guest mode still works in memory for this tab.
  }
}

export function friendlyAuthError(error: unknown): string {
  const record = typeof error === 'object' && error !== null ? (error as { message?: unknown; code?: unknown }) : null;
  const message =
    error instanceof Error
      ? error.message
      : typeof error === 'string'
        ? error
        : typeof record?.message === 'string'
          ? record.message
          : '';
  const lower = message.toLowerCase();
  const code = error instanceof Error && 'code' in error ? (error as { code?: unknown }).code : record?.code;
  const errorCode = typeof code === 'string' ? code : '';
  if (lower.includes('invalid login credentials')) return 'Incorrect email or password. Please try again.';
  if (lower.includes('email not confirmed')) return 'Please confirm your email using the link we sent, then log in.';
  if (lower.includes('already registered') || lower.includes('already exists')) {
    return 'An account with this email already exists. Try logging in instead.';
  }
  if (errorCode === 'over_email_send_rate_limit' || lower.includes('email rate limit')) {
    return 'Too many confirmation emails requested. Check your inbox, or wait up to an hour before trying again.';
  }
  if (errorCode === 'over_request_rate_limit' || lower.includes('rate limit') || lower.includes('too many')) {
    return 'Too many attempts. Please wait a minute and try again.';
  }
  if (lower.includes('failed to fetch') || lower.includes('network')) {
    return 'Could not reach the authentication service. Check your connection and try again.';
  }
  if (lower.includes('password should be at least')) return 'Password must be at least 8 characters long.';
  if (lower.includes('unable to validate email') || lower.includes('invalid email')) return 'Please enter a valid email address.';
  return message || 'Authentication failed. Please try again.';
}

export function AuthProvider({ children }: { children: ReactNode }): JSX.Element {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState<boolean>(isSupabaseConfigured);
  const [guestMode, setGuestMode] = useState<boolean>(() => readGuestFlag());

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }
    let active = true;
    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!active) return;
        setSession(data.session);
        if (data.session?.user) {
          setGuestMode(false);
          writeGuestFlag(false);
        }
      })
      .catch(() => undefined)
      .finally(() => {
        if (active) setLoading(false);
      });

    const { data: subscription } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      if (nextSession?.user) {
        setGuestMode(false);
        writeGuestFlag(false);
      }
      setLoading(false);
    });

    return () => {
      active = false;
      subscription.subscription.unsubscribe();
    };
  }, []);

  const continueAsGuest = useCallback(() => {
    if (session?.user) return;
    writeGuestFlag(true);
    setGuestMode(true);
  }, [session]);

  const exitGuestMode = useCallback(() => {
    writeGuestFlag(false);
    setGuestMode(false);
  }, []);

  const signOut = useCallback(async () => {
    if (supabase) await supabase.auth.signOut();
    writeGuestFlag(false);
    setGuestMode(false);
    setSession(null);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user: session?.user ?? null,
      session,
      loading,
      configured: isSupabaseConfigured,
      guestMode,
      continueAsGuest,
      exitGuestMode,
      signOut,
    }),
    [session, loading, guestMode, continueAsGuest, exitGuestMode, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}
