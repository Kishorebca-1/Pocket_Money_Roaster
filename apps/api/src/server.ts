import 'dotenv/config';
import { createApp } from './app.js';
import { isDatabaseConfigured, isGeminiConfigured, isNeonAuthConfigured, loadConfig } from './config/env.js';

const config = loadConfig();
const app = createApp({ config });

const server = app.listen(config.port, () => {
  const aiMode = config.mockAi ? 'MOCK (clearly labelled demo responses)' : isGeminiConfigured(config) ? `Gemini (${config.geminiModel})` : 'NOT CONFIGURED';
  console.log(`[api] Pocket Roast API listening on http://localhost:${config.port}`);
  console.log(`[api] AI mode: ${aiMode}`);
  console.log(`[api] Neon Auth: ${isNeonAuthConfigured(config) ? 'configured' : 'not configured (guest + mock AI still work)'}`);
  console.log(`[api] Neon Postgres: ${isDatabaseConfigured(config) ? 'configured' : 'not configured'}`);
  console.log(`[api] Allowed origins: ${config.clientOrigins.join(', ')}`);
});

function shutdown(signal: string): void {
  console.log(`[api] ${signal} received, shutting down...`);
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 5000).unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
