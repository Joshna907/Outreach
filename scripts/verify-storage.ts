import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { loadEnvFile } from 'node:process';
import { writeFile } from 'node:fs/promises';
import { buildApp } from '../src/app.js';
import { databaseOptionsFromEnv } from '../src/storage.js';

if (existsSync('.env')) loadEnvFile('.env');
const database = { ...databaseOptionsFromEnv(process.env), requireRemoteStorage: true };
let app = await buildApp({ ...database, ai: { enabled: false } });
let cookie: string | undefined;
let csrf: string | undefined;
try {
  const created = await app.inject({ method: 'POST', url: '/v1/browser-session', payload: {} });
  assert.equal(created.statusCode, 201, created.body);
  cookie = String(created.headers['set-cookie']).split(';')[0]!;
  csrf = created.json().csrfToken;
  const headers = { cookie, 'x-csrf-token': csrf! };
  const profile = { name: 'Durability Check', headline: 'I build backend tools.', skills: ['Node.js'], interests: [], targetRoles: [], preferredLocations: [], projects: [] };
  assert.equal((await app.inject({ method: 'PUT', url: '/v1/profile', headers, payload: profile })).statusCode, 200);
  const draft = await app.inject({ method: 'POST', url: '/v1/drafts', headers, payload: { startupId: 'razorpay', founderId: 'shashank-kumar', generationMode: 'template' } });
  assert.equal(draft.statusCode, 201, draft.body);
  const draftUrl = `/v1/drafts/${draft.json().id}`;
  assert.equal((await app.inject({ method: 'PATCH', url: draftUrl, headers, payload: { subject: 'Durability test edit', status: 'reviewed' } })).statusCode, 200);
  await app.close();
  app = await buildApp({ ...database, ai: { enabled: false } });
  assert.equal((await app.inject({ url: '/v1/browser-session', headers: { cookie } })).statusCode, 200);
  assert.equal((await app.inject({ url: '/v1/profile', headers: { cookie } })).json().name, profile.name);
  const restored = await app.inject({ url: draftUrl, headers: { cookie } });
  assert.equal(restored.statusCode, 200);
  assert.equal(restored.json().subject, 'Durability test edit');
  assert.equal(restored.json().status, 'reviewed');
  const other = await app.inject({ method: 'POST', url: '/v1/browser-session', payload: {} });
  const otherCookie = String(other.headers['set-cookie']).split(';')[0]!;
  assert.equal((await app.inject({ url: draftUrl, headers: { cookie: otherCookie } })).statusCode, 404);
  assert.equal((await app.inject({ method: 'DELETE', url: '/v1/session', headers: { cookie: otherCookie, 'x-csrf-token': other.json().csrfToken } })).statusCode, 204);
  assert.equal((await app.inject({ method: 'DELETE', url: '/v1/session', headers })).statusCode, 204);
  cookie = undefined;
  const evidence = { checkedAt: new Date().toISOString(), provider: 'Turso/libSQL', verified: ['browser session survives app replacement', 'profile survives', 'reviewed draft edit survives', 'workspace isolation', 'session deletion'], modelCalls: 0, emailsSent: 0, testWorkspacesDeleted: true };
  await writeFile(new URL('../submission/storage-verification.json', import.meta.url), JSON.stringify(evidence, null, 2) + '\n');
  console.log(JSON.stringify(evidence, null, 2));
} finally {
  if (cookie && csrf) await app.inject({ method: 'DELETE', url: '/v1/session', headers: { cookie, 'x-csrf-token': csrf } }).catch(() => {});
  await app.close();
}
