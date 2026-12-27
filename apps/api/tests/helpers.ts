import { createApp } from '../src/app.js';
import type { AppConfig } from '../src/config/env.js';
import { createMemoryBackend, type MemoryBackend } from '../src/database/memory.js';
import type { AuthService } from '../src/database/types.js';
import type { AiProvider } from '../src/services/ai/types.js';
import { createMockAiProvider } from '../src/services/ai/mock.js';
import type { SmsWebhookIngestFn } from '../src/services/smsService.js';

export const testConfig: AppConfig = {
  nodeEnv: 'test',
  port: 4000,
  clientOrigins: ['http://localhost:5173'],
  databaseUrl: null,
  neonAuthUrl: 'https://example.neonauth.local/neondb/auth',
  geminiApiKey: null,
  geminiModel: 'gemini-3.5-flash-lite',
  grokApiKey: null,
  grokModel: 'grok-3-mini',
  mockAi: true,
  elevenLabsApiKey: null,
  elevenLabsVoiceId: 'JBFqnCBsd6RMkjVDRZzb',
  googleClientId: null,
  googleClientSecret: null,
  googleRedirectUri: null,
  gmailTokenEncryptionKey: null,
};

export const fakeAuthService: AuthService = {
  async verifyToken(token) {
    if (!token.startsWith('test-')) return null;
    const id = token.slice('test-'.length);
    if (!id) return null;
    return { id, email: `${id}@example.test` };
  },
};

export function authHeader(userId = 'user-1'): Record<string, string> {
  return { Authorization: `Bearer test-${userId}` };
}

export interface TestContext {
  app: ReturnType<typeof createApp>;
  backend: MemoryBackend;
}

export function createTestContext(overrides: {
  config?: Partial<AppConfig>;
  aiProvider?: AiProvider;
  smsWebhookIngest?: SmsWebhookIngestFn;
} = {}): TestContext {
  const backend = createMemoryBackend();
  const config: AppConfig = { ...testConfig, ...overrides.config };
  const app = createApp({
    config,
    aiProvider: overrides.aiProvider ?? createMockAiProvider(),
    authService: fakeAuthService,
    createStoreForUser: (user) => backend.createStoreForUser(user.id),
    smsWebhookIngest: overrides.smsWebhookIngest,
  });
  return { app, backend };
}
