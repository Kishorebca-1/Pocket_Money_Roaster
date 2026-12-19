import type { RequestHandler } from 'express';
import rateLimit from 'express-rate-limit';

function limitHandler(_req: unknown, res: { status: (code: number) => { json: (body: unknown) => void } }, _next: unknown, options: { message?: unknown }) {
  res.status(429).json({
    error: {
      code: 'RATE_LIMITED',
      message: typeof options.message === 'string' ? options.message : 'Too many requests. Please slow down and try again shortly.',
    },
  });
}

export interface RateLimiters {
  api: RequestHandler;
  ai: RequestHandler;
}

/**
 * Global API limiter plus a stricter AI limiter. Guest AI requests (no authenticated
 * user) receive a much smaller budget than signed-in users.
 */
export function createRateLimiters(enabled: boolean): RateLimiters {
  const passthrough: RequestHandler = (_req, _res, next) => next();
  if (!enabled) return { api: passthrough, ai: passthrough };

  const api = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 600,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    handler: limitHandler as never,
    message: 'Too many requests. Please slow down and try again in a few minutes.',
  });

  const ai = rateLimit({
    windowMs: 60 * 1000,
    limit: (req) => (req.user ? 60 : 15),
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    handler: limitHandler as never,
    message: 'Too many AI requests. Give the roast master a short break and try again in a minute.',
  });

  return { api, ai };
}
