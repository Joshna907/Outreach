import { existsSync } from 'node:fs';
import { loadEnvFile } from 'node:process';
import { resolve } from 'node:path';
import { createRemoteClient, databaseOptionsFromEnv } from '../src/storage.js';
import { RemoteStore } from '../src/remote-store.js';
import { migrateSqlite } from '../src/storage-migration.js';

if (existsSync('.env')) loadEnvFile('.env');
const config = databaseOptionsFromEnv(process.env);
const source = resolve(config.databasePath ?? './data/proofr.sqlite');
if (!existsSync(source)) throw new Error('The source DATABASE_PATH does not exist. No database was changed.');
// Initialise tables first; this also removes expired records, matching normal startup.
const initial = await RemoteStore.open(createRemoteClient(config));
await initial.close();
const destination = createRemoteClient(config);
try {
  const result = await migrateSqlite(source, destination);
  console.log(JSON.stringify({ migrated: result, sourceUnchanged: true, sessionExpiryPreserved: true }));
} catch {
  // Avoid logging provider errors that can include URLs, tokens or SQL payloads.
  throw new Error('Import failed. Check that the source has the legacy schema, the destination is empty, and data is below the 3 MiB import limit. No partial import was committed; the source is unchanged.');
} finally { destination.close(); }
