import { createRemoteJWKSet, jwtVerify } from 'jose';
import type { AuthService, AuthUser } from './types.js';

/**
 * Verifies Bearer JWTs issued by Neon Auth (Managed Better Auth) against its
 * JWKS endpoint (`${NEON_AUTH_URL}/.well-known/jwks.json`).
 */
export function createNeonAuthService(neonAuthUrl: string): AuthService {
  const base = neonAuthUrl.replace(/\/+$/, '');
  const jwks = createRemoteJWKSet(new URL(`${base}/.well-known/jwks.json`));

  return {
    async verifyToken(token: string): Promise<AuthUser | null> {
      try {
        const { payload } = await jwtVerify(token, jwks);
        if (!payload.sub || typeof payload.sub !== 'string') {
          return null;
        }
        return {
          id: payload.sub,
          email: typeof payload.email === 'string' ? payload.email : undefined,
        };
      } catch {
        return null;
      }
    },
  };
}
