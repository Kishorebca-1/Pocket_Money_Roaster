import { z } from 'zod';

const booleanFromString = z
  .union([z.boolean(), z.string()])
  .transform((value) => (typeof value === 'boolean' ? value : ['true', '1', 'yes', 'on'].includes(value.toLowerCase())))
  .pipe(z.boolean());

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  CLIENT_ORIGIN: z.string().default('http://localhost:5173'),
  DATABASE_URL: z.string().min(1).optional().or(z.literal('')),
  NEON_AUTH_URL: z.string().url().optional().or(z.literal('')),
  GEMINI_API_KEY: z.string().min(1).optional().or(z.literal('')),
  GEMINI_MODEL: z.string().min(1).default('gemini-3.5-flash-lite'),
  GROK_API_KEY: z.string().min(1).optional().or(z.literal('')),
  GROK_MODEL: z.string().min(1).default('grok-3-mini'),
  MOCK_AI: booleanFromString.default(false),
  ELEVENLABS_API_KEY: z.string().min(1).optional().or(z.literal('')),
  ELEVENLABS_VOICE_ID: z.string().min(1).default('JBFqnCBsd6RMkjVDRZzb'),
  GOOGLE_CLIENT_ID: z.string().min(1).optional().or(z.literal('')),
  GOOGLE_CLIENT_SECRET: z.string().min(1).optional().or(z.literal('')),
  GOOGLE_REDIRECT_URI: z.string().url().optional().or(z.literal('')),
  GMAIL_TOKEN_ENCRYPTION_KEY: z.string().min(32).optional().or(z.literal('')),
});

export interface AppConfig {
  nodeEnv: 'development' | 'test' | 'production';
  port: number;
  clientOrigins: string[];
  databaseUrl: string | null;
  neonAuthUrl: string | null;
  geminiApiKey: string | null;
  geminiModel: string;
  grokApiKey: string | null;
  grokModel: string;
  mockAi: boolean;
  elevenLabsApiKey: string | null;
  elevenLabsVoiceId: string;
  googleClientId: string | null;
  googleClientSecret: string | null;
  googleRedirectUri: string | null;
  gmailTokenEncryptionKey: string | null;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const parsed = envSchema.safeParse(env);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`).join('; ');
    throw new Error(`Invalid environment configuration: ${issues}`);
  }
  const values = parsed.data;
  const origins = values.CLIENT_ORIGIN.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  return {
    nodeEnv: values.NODE_ENV,
    port: values.PORT,
    clientOrigins: origins.length > 0 ? origins : ['http://localhost:5173'],
    databaseUrl: values.DATABASE_URL || null,
    neonAuthUrl: values.NEON_AUTH_URL || null,
    geminiApiKey: values.GEMINI_API_KEY || null,
    geminiModel: values.GEMINI_MODEL,
    grokApiKey: values.GROK_API_KEY || null,
    grokModel: values.GROK_MODEL,
    mockAi: values.MOCK_AI,
    elevenLabsApiKey: values.ELEVENLABS_API_KEY || null,
    elevenLabsVoiceId: values.ELEVENLABS_VOICE_ID,
    googleClientId: values.GOOGLE_CLIENT_ID || null,
    googleClientSecret: values.GOOGLE_CLIENT_SECRET || null,
    googleRedirectUri: values.GOOGLE_REDIRECT_URI || null,
    gmailTokenEncryptionKey: values.GMAIL_TOKEN_ENCRYPTION_KEY || null,
  };
}

export function isDatabaseConfigured(config: AppConfig): boolean {
  return Boolean(config.databaseUrl);
}

export function isNeonAuthConfigured(config: AppConfig): boolean {
  return Boolean(config.neonAuthUrl);
}

export function isGeminiConfigured(config: AppConfig): boolean {
  return Boolean(config.geminiApiKey);
}
