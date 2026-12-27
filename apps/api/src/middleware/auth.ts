import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { isNeonAuthConfigured, type AppConfig } from '../config/env.js';
import type { AuthService, AuthUser, DataStore } from '../database/types.js';
import { ServiceUnavailableError, UnauthorizedError } from '../utils/errors.js';

export interface AuthMiddlewareDeps {
  config: AppConfig;
  authService: AuthService;
  createStoreForUser: (user: AuthUser, accessToken: string) => DataStore;
}

/**
 * Resolves a Neon Auth JWT when an Authorization: Bearer header is present.
 * - No header => guest request continues (req.user stays undefined).
 * - Invalid/expired token => 401 so the client can refresh its session.
 * - Valid token => req.user + request-scoped DataStore (carrying the user's JWT) attached.
 */
export function createOptionalAuth(deps: AuthMiddlewareDeps): RequestHandler {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      const header = req.header('authorization');
      if (!header) {
        next();
        return;
      }

      const [scheme, token, ...rest] = header.trim().split(/\s+/);
      if (!scheme || scheme.toLowerCase() !== 'bearer' || !token || rest.length > 0) {
        throw new UnauthorizedError('Invalid authorization header.');
      }
      if (!isNeonAuthConfigured(deps.config)) {
        throw new ServiceUnavailableError('AUTH_NOT_CONFIGURED', 'Sign-in is not configured on this server.');
      }

      const user = await deps.authService.verifyToken(token);
      if (!user) throw new UnauthorizedError('Your session is invalid or has expired. Please sign in again.');

      req.user = user;
      req.accessToken = token;
      req.store = deps.createStoreForUser(user, token);
      next();
    } catch (error) {
      next(error);
    }
  };
}

export function requireAuth(req: Request, _res: Response, next: NextFunction): void {
  if (!req.user || !req.store) {
    next(new UnauthorizedError('You need to sign in to do that.'));
    return;
  }
  next();
}
