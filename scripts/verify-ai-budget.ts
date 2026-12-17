import assert from 'node:assert/strict';
import { loadEnvFile } from 'node:process';
import { existsSync } from 'node:fs';
import { writeFile } from 'node:fs/promises';
import { databaseOptionsFromEnv, openStore } from '../src/storage.js';
import { DEFAULT_GROQ_BUDGET } from '../src/groq.js';

if (existsSync('.env')) loadEnvFile('.env');
const config = { ...databaseOptionsFromEnv(process.env), requireRemoteStorage: true };
const first = await openStore(config);
try {
  // One metadata-only reservation, no prompts, inference or workspace reads.
  const reserved = await first.reserveAiBudget(1, DEFAULT_GROQ_BUDGET);
  assert.equal(reserved.allowed, true, 'Shared quota is already exhausted. Wait for its reset; do not clear usage to pass this check.');
} finally { await first.close(); }
const replacement = await openStore(config);
try {
  const blocked = await replacement.reserveAiBudget(1, { ...DEFAULT_GROQ_BUDGET, rpm: 1 });
  assert.equal(blocked.allowed, false, 'The first reservation must still exist after client replacement.');
  const report = { checkedAt: new Date().toISOString(), database: 'Turso/libSQL', sharedReservationSurvivesReplacement: true, metadataOnlyReservation: true, realModelCalls: 0, emailsSent: 0, note: 'One conservative request reservation remains in the rolling ledger; no existing workspace payload was read or migrated.' };
  await writeFile(new URL('../submission/ai-budget-verification.json', import.meta.url), JSON.stringify(report, null, 2) + '\n');
  console.log(JSON.stringify(report, null, 2));
} finally { await replacement.close(); }
