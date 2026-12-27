import express, { type Express } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { LIMITS } from '@pocket-roast/shared';
import { isDatabaseConfigured, isNeonAuthConfigured, type AppConfig } from './config/env.js';
import { createAllowanceController } from './controllers/allowanceController.js';
import { createAiController } from './controllers/aiController.js';
import { createDashboardController } from './controllers/dashboardController.js';
import { createExpenseController } from './controllers/expenseController.js';
import { createSavingsController } from './controllers/savingsController.js';
import { createHealthHandler } from './controllers/healthController.js';
import { createNeonAuthService } from './database/neonAuth.js';
import { createPgPool, createPostgresSmsWebhookIngest, createPostgresStore } from './database/postgres.js';
import type { AuthService, AuthUser, DataStore } from './database/types.js';
import { createOptionalAuth, requireAuth } from './middleware/auth.js';
import { createErrorHandler, notFoundHandler } from './middleware/error.js';
import { createRateLimiters } from './middleware/rateLimit.js';
import { requestIdMiddleware } from './middleware/requestId.js';
import { createAllowanceRouter } from './routes/allowance.routes.js';
import { createAiRouter } from './routes/ai.routes.js';
import { createDashboardRouter } from './routes/dashboard.routes.js';
import { createExpenseRouter } from './routes/expense.routes.js';
import { createSavingsRouter } from './routes/savings.routes.js';
import { createGmailRouter } from './routes/gmail.routes.js';
import { createGmailController } from './controllers/gmailController.js';
import { createSmsController } from './controllers/smsController.js';
import { createSmsRouter } from './routes/sms.routes.js';
import type { SmsWebhookIngestFn } from './services/smsService.js';
import { createAiProvider, createAiService, type AiProvider, type AiService } from './services/ai/index.js';
import { AppError, ServiceUnavailableError } from './utils/errors.js';
import { IdempotencyStore } from './utils/idempotency.js';

export interface CreateAppOptions {
  config: AppConfig;
  /** Override the AI provider (tests inject the mock provider). */
  aiProvider?: AiProvider;
  /** Override the whole AI service. */
  aiService?: AiService;
  /** Override JWT verification (tests use a fake verifier). */
  authService?: AuthService;
  /** Override request-scoped DataStore creation (tests use an in-memory backend). */
  createStoreForUser?: (user: AuthUser, accessToken: string) => DataStore;
  idempotency?: IdempotencyStore;
  smsWebhookIngest?: SmsWebhookIngestFn;
}

export function createApp(options: CreateAppOptions): Express {
  const { config } = options;
  const logErrors = config.nodeEnv !== 'test';
  const idempotency = options.idempotency ?? new IdempotencyStore(LIMITS.idempotencyTtlMs);
  const aiService = options.aiService ?? createAiService(options.aiProvider ?? createAiProvider(config), idempotency);

  const neonAuthReady = isNeonAuthConfigured(config);
  const databaseReady = isDatabaseConfigured(config);
  const pgPool = databaseReady ? createPgPool(config.databaseUrl!) : null;
  const pgStore = pgPool ? createPostgresStore(pgPool) : null;

  const authService: AuthService =
    options.authService ??
    (neonAuthReady
      ? createNeonAuthService(config.neonAuthUrl!)
      : { async verifyToken() { return null; } });

  const createStoreForUser: (user: AuthUser, accessToken: string) => DataStore =
    options.createStoreForUser ??
    (() => {
      if (pgStore) {
        return pgStore;
      }
      throw new ServiceUnavailableError('DATABASE_NOT_CONFIGURED', 'Database is not configured on this server.');
    });

  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(helmet());
  app.use(requestIdMiddleware);

  const allowedOrigins = new Set(config.clientOrigins);
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || allowedOrigins.has(origin)) {
          callback(null, true);
          return;
        }
        callback(new AppError(403, 'CORS_NOT_ALLOWED', 'This origin is not allowed to access the API.'));
      },
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'Idempotency-Key', 'X-Request-Id'],
      maxAge: 600,
    }),
  );

  const json32kb = express.json({ limit: '32kb' });
  app.use((req, res, next) => {
    if (req.path === '/api/ai/upload-document' || req.path === '/api/ai/statement/upload') {
      next();
      return;
    }
    json32kb(req, res, next);
  });

  const limiters = createRateLimiters(config.nodeEnv !== 'test');
  const smsWebhookIngest =
    options.smsWebhookIngest ?? (pgPool ? createPostgresSmsWebhookIngest(pgPool) : undefined);
  const smsController = createSmsController(config, smsWebhookIngest);
  app.post('/api/sms/webhook', limiters.api, smsController.webhook!);
  app.get('/api/health', createHealthHandler(config));
  app.use('/api', limiters.api);

  const optionalAuth = createOptionalAuth({ config, authService, createStoreForUser });
  app.use('/api/ai', optionalAuth, limiters.ai, createAiRouter(createAiController(aiService, config)));

  app.use(
    '/api/expenses',
    optionalAuth,
    requireAuth,
    createExpenseRouter(createExpenseController(idempotency)),
  );
  app.use(
    '/api/allowance',
    optionalAuth,
    requireAuth,
    createAllowanceRouter(createAllowanceController()),
  );
  app.use(
    '/api/dashboard',
    optionalAuth,
    requireAuth,
    createDashboardRouter(createDashboardController()),
  );
  app.use('/api/savings', optionalAuth, requireAuth, createSavingsRouter(createSavingsController()));
  const gmailController = createGmailController(config, pgPool);
  // Google redirects the browser without the Pocket Roast bearer header. The
  // callback validates its one-time state, which is bound to the initiating user.
  app.get('/api/gmail/callback', gmailController.callback!);
  app.use('/api/gmail', optionalAuth, requireAuth, createGmailRouter(gmailController));
  app.use('/api/sms', optionalAuth, requireAuth, createSmsRouter(smsController));

  app.use(notFoundHandler);
  app.use(createErrorHandler({ logErrors }));
  return app;
}
