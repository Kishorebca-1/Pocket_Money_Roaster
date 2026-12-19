function trimTrailingSlash(value: string): string {
  return value.replace(/\/+$/, '');
}

export const env = {
  // VITE_API_BASE_URL is the documented variable; VITE_API_URL is accepted as a fallback for existing setups.
  apiBaseUrl: trimTrailingSlash(import.meta.env.VITE_API_BASE_URL || import.meta.env.VITE_API_URL || 'http://localhost:4000'),
  supabaseUrl: (import.meta.env.VITE_SUPABASE_URL ?? '').trim(),
  supabasePublishableKey: (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? '').trim(),
} as const;

export const isSupabaseConfigured = Boolean(env.supabaseUrl && env.supabasePublishableKey);
