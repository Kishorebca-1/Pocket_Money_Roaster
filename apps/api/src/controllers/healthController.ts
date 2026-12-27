import type { RequestHandler } from 'express';
import { isDatabaseConfigured, isGeminiConfigured, isNeonAuthConfigured, type AppConfig } from '../config/env.js';

export function createHealthHandler(config: AppConfig): RequestHandler {
  return (_req, res) => {
    res.status(200).json({
      status: 'ok',
      service: 'pocket-roast-api',
      time: new Date().toISOString(),
      ai: {
        mode: config.mockAi ? 'mock' : isGeminiConfigured(config) ? 'gemini' : 'unconfigured',
        model: config.mockAi || !isGeminiConfigured(config) ? null : config.geminiModel,
      },
      auth: { configured: isNeonAuthConfigured(config), provider: 'neon' },
      database: {
        provider: isDatabaseConfigured(config) ? 'neon' : 'unconfigured',
      },
    });
  };
}
