function trimTrailingSlash(value: string): string {
  return value.replace(/\/+$/, '');
}

export const env = {
  // VITE_API_BASE_URL is the documented variable; VITE_API_URL is accepted as a fallback for existing setups.
  apiBaseUrl: trimTrailingSlash(import.meta.env.VITE_API_BASE_URL || import.meta.env.VITE_API_URL || 'http://localhost:4000'),
  neonAuthUrl: trimTrailingSlash((import.meta.env.VITE_NEON_AUTH_URL ?? '').trim()),
} as const;

export const isNeonAuthConfigured = Boolean(env.neonAuthUrl);
