import { createClient } from '@libsql/client/http';
import { Store, type StoreOptions, type WorkspaceStore } from './store.js';
import { RemoteStore } from './remote-store.js';

export type DatabaseOptions = {
  databasePath?: string;
  databaseUrl?: string;
  databaseAuthToken?: string;
  requireRemoteStorage?: boolean;
};

export function databaseOptionsFromEnv(env: NodeJS.ProcessEnv): DatabaseOptions {
  return {
    databasePath: env.DATABASE_PATH,
    databaseUrl: env.TURSO_DATABASE_URL,
    databaseAuthToken: env.TURSO_AUTH_TOKEN,
    requireRemoteStorage: env.RENDER === 'true' || env.REQUIRE_REMOTE_STORAGE === 'true',
  };
}

export async function openStore(options: DatabaseOptions & { storage?: StoreOptions }): Promise<WorkspaceStore> {
  const url = options.databaseUrl?.trim();
  const authToken = options.databaseAuthToken?.trim();
  if (!url && !authToken && !options.requireRemoteStorage) return new Store(options.databasePath ?? './data/proofr.sqlite', options.storage);
  return RemoteStore.open(createRemoteClient(options), options.storage);
}

export function createRemoteClient(options: DatabaseOptions) {
  const url = options.databaseUrl?.trim();
  const authToken = options.databaseAuthToken?.trim();
  if (!url || !authToken) throw new Error('Durable storage requires both TURSO_DATABASE_URL and TURSO_AUTH_TOKEN. Configure them in Render Environment; local SQLite is disabled on Render.');
  let parsed: URL;
  try { parsed = new URL(url); } catch { throw new Error('TURSO_DATABASE_URL must be a valid libsql:// or https:// database URL.'); }
  if (!['libsql:', 'https:'].includes(parsed.protocol) || !parsed.hostname || parsed.username || parsed.password || parsed.search || parsed.hash) {
    throw new Error('TURSO_DATABASE_URL must be a credential-free libsql:// or https:// database URL.');
  }
  return createClient({
    url, authToken, concurrency: 4,
    // The SDK supplies its own Request implementation. Copy fields explicitly so
    // native Node fetch does not mistake it for a URL string.
    fetch: async (request: Request) => fetch(request.url, {
      method: request.method, headers: Object.fromEntries(request.headers),
      body: ['GET', 'HEAD'].includes(request.method) ? undefined : await request.text(),
      redirect: 'error', signal: AbortSignal.timeout(10_000),
    }),
  });
}
