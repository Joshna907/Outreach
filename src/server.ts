import { loadEnvFile } from 'node:process';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { buildApp } from './app.js';

if (existsSync('.env')) loadEnvFile('.env');
const port = Number(process.env.PORT ?? 3001);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('PORT must be an integer between 1 and 65535.');
}
const app = await buildApp({
  databasePath: process.env.DATABASE_PATH,
  corsOrigin: process.env.CORS_ORIGIN,
  logger: true,
  trustLocalProxy: process.env.TRUST_LOCAL_PROXY !== 'false',
  staticDirectory: existsSync('web/dist/index.html') ? resolve('web/dist') : undefined,
  ai: {
    enabled: process.env.AI_ENABLED !== 'false',
    baseUrl: process.env.AI_BASE_URL,
    model: process.env.AI_MODEL,
    timeoutMs: process.env.AI_TIMEOUT_MS === undefined ? undefined : Number(process.env.AI_TIMEOUT_MS),
  },
});
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, async () => { await app.close(); process.exit(0); });
}
try {
  await app.listen({ port, host: process.env.HOST ?? '127.0.0.1' });
} catch (error) {
  app.log.error(error);
  await app.close();
  process.exitCode = 1;
}
