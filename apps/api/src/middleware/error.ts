import type { ErrorRequestHandler, RequestHandler } from 'express';
import { ZodError } from 'zod';
import { AppError } from '../utils/errors.js';

export const notFoundHandler: RequestHandler = (req, res) => {
  res.status(404).json({
    error: { code: 'ROUTE_NOT_FOUND', message: 'That API route does not exist.', requestId: req.requestId },
  });
};

export function createErrorHandler(options: { logErrors: boolean }): ErrorRequestHandler {
  return (error: unknown, req, res, next) => {
    if (res.headersSent) {
      next(error);
      return;
    }

    const requestId = req.requestId;

    if (error instanceof AppError) {
      if (error.status >= 500 && options.logErrors) {
        console.error(`[api] ${requestId} ${req.method} ${req.path} -> ${error.code}`, error.message);
      }
      res.status(error.status).json({
        error: {
          code: error.code,
          message: error.message,
          ...(error.status < 500 && error.details !== undefined ? { details: error.details } : {}),
          requestId,
        },
      });
      return;
    }

    if (error instanceof ZodError) {
      const fieldErrors: Record<string, string[]> = {};
      for (const issue of error.issues) {
        const key = issue.path.join('.') || '_root';
        (fieldErrors[key] ??= []).push(issue.message);
      }
      res.status(400).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: error.issues[0]?.message ?? 'Some details need fixing.',
          details: fieldErrors,
          requestId,
        },
      });
      return;
    }

    const maybeHttpError = error as { type?: string; status?: number };
    if (maybeHttpError?.type === 'entity.too.large') {
      res.status(413).json({
        error: { code: 'PAYLOAD_TOO_LARGE', message: 'The request body is too large.', requestId },
      });
      return;
    }
    if (error instanceof SyntaxError && maybeHttpError.status === 400) {
      res.status(400).json({
        error: { code: 'INVALID_JSON', message: 'The request body is not valid JSON.', requestId },
      });
      return;
    }
    if (maybeHttpError?.type === 'entity.parse.failed') {
      res.status(400).json({
        error: { code: 'INVALID_JSON', message: 'The request body is not valid JSON.', requestId },
      });
      return;
    }

    if (options.logErrors) {
      console.error(`[api] ${requestId} ${req.method} ${req.path} -> unhandled error`, error);
    }
    res.status(500).json({
      error: { code: 'INTERNAL_ERROR', message: 'Something went wrong on our side. Please try again.', requestId },
    });
  };
}
