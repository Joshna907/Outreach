import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import { buildApp } from '../src/app.js';
import { demoStartups } from '../src/fixtures.js';
import { rankStartups, scoreStartup } from '../src/matching.js';
import type { ProfileInput } from '../src/schemas.js';
import type { Draft } from '../src/schemas.js';
import { Store } from '../src/store.js';
import { createDraft } from '../src/drafting.js';

const profile: ProfileInput = {
  name: 'Test Candidate', headline: 'I build backend tools.',
  skills: ['TypeScript', 'Node.js', 'PostgreSQL'], interests: ['payments'],
  targetRoles: ['Backend Engineer'], preferredLocations: ['Bengaluru'],
  projects: [{ name: 'Task Queue', summary: 'Built a queue for a personal project.', skills: ['Node.js'] }],
};

test('historical AI drafts remain readable without being attributed to Groq', t => {
  const store = new Store(':memory:');
  t.after(() => store.close());
  const session = store.createSession();
  const owner = store.authenticate(session.token)!;
  const startup = demoStartups[0]!;
  const draft = createDraft({ ...profile, updatedAt: new Date().toISOString() }, startup, startup.founders[0]!);
  const historical = { ...draft, generator: 'local-ai', generation: {
    requestedMode: 'ai', provider: 'llama.cpp', model: 'historical-model', fallbackReason: null, elapsedMs: 10,
  } };
  store.saveDraft(owner, historical as unknown as Draft);
  const restored = store.getDraft(owner, draft.id)!;
  assert.equal(restored.generator, 'ai');
  assert.equal(restored.generation?.provider, 'legacy');
  assert.equal(restored.generation?.model, 'historical-model');
  assert.equal(restored.body, draft.body);
  assert.equal(store.listDrafts(owner, 10, 0)[0]?.generation?.provider, 'legacy');
});
type App = Awaited<ReturnType<typeof buildApp>>;
async function session(app: App) {
  const response = await app.inject({ method: 'POST', url: '/v1/sessions', payload: {} });
  assert.equal(response.statusCode, 201);
  return { authorization: `Bearer ${response.json().token}` };
}
async function saveProfile(app: App, headers: Record<string, string>) {
  const response = await app.inject({ method: 'PUT', url: '/v1/profile', headers, payload: profile });
  assert.equal(response.statusCode, 200);
}
async function draft(app: App, headers: Record<string, string>) {
  const response = await app.inject({
    method: 'POST', url: '/v1/drafts', headers,
    payload: { startupId: 'demo-payments', founderId: 'demo-founder-payments' },
  });
  assert.equal(response.statusCode, 201);
  return response.json();
}

test('end-to-end profile, ranking, draft, edit, list and delete without sending', async t => {
  const app = await buildApp({ startups: demoStartups, databasePath: ':memory:' });
  t.after(() => app.close());
  const headers = await session(app);
  await saveProfile(app, headers);
  const matches = await app.inject({ url: '/v1/matches', headers });
  assert.equal(matches.statusCode, 200);
  assert.equal(matches.json().matches[0].startup.id, 'demo-payments');
  assert.equal(matches.json().matches[0].score, 100);
  const created = await draft(app, headers);
  assert.equal(created.generator, 'template');
  assert.equal(created.isDemo, true);
  assert.equal(created.recipientEmail, null);
  assert.equal(created.mailboxStatus, 'not_checked');
  assert.match(created.body, /Task Queue/);
  assert.doesNotMatch(created.body, /following your|hiring for|Microsoft|Stanford/);
  assert.ok(created.warnings.some((warning: string) => warning.includes('Fictional')));
  const edited = await app.inject({
    method: 'PATCH', url: `/v1/drafts/${created.id}`, headers,
    payload: { subject: 'My edited subject', status: 'reviewed' },
  });
  assert.equal(edited.statusCode, 200);
  assert.equal(edited.json().status, 'reviewed');
  const changed = await app.inject({
    method: 'PATCH', url: `/v1/drafts/${created.id}`, headers, payload: { body: 'New draft body' },
  });
  assert.equal(changed.json().status, 'draft');
  const list = await app.inject({ url: '/v1/drafts', headers });
  assert.equal(list.json().drafts.length, 1);
  assert.equal(list.json().drafts[0].subject, 'My edited subject');
  assert.equal((await app.inject({ method: 'DELETE', url: `/v1/drafts/${created.id}`, headers })).statusCode, 204);
  assert.equal((await app.inject({ url: `/v1/drafts/${created.id}`, headers })).statusCode, 404);
  assert.equal((await app.inject({ method: 'POST', url: '/v1/send', headers })).statusCode, 404);
});

test('private profile and draft routes require a valid session', async t => {
  const app = await buildApp({ startups: demoStartups, databasePath: ':memory:' });
  t.after(() => app.close());
  for (const url of ['/v1/profile', '/v1/matches', '/v1/drafts']) {
    assert.equal((await app.inject({ url })).statusCode, 401);
    assert.equal((await app.inject({ url, headers: { authorization: `Bearer ${'a'.repeat(64)}` } })).statusCode, 401);
  }
  const headers = await session(app);
  assert.equal((await app.inject({ url: '/v1/matches', headers })).json().error.code, 'PROFILE_REQUIRED');
});

test('another session cannot read, change, or delete a draft', async t => {
  const app = await buildApp({ startups: demoStartups, databasePath: ':memory:' });
  t.after(() => app.close());
  const owner = await session(app);
  const other = await session(app);
  await saveProfile(app, owner);
  const created = await draft(app, owner);
  assert.equal((await app.inject({ url: '/v1/profile', headers: other })).statusCode, 409);
  assert.deepEqual((await app.inject({ url: '/v1/drafts', headers: other })).json().drafts, []);
  for (const method of ['GET', 'PATCH', 'DELETE'] as const) {
    const response = await app.inject({ method, url: `/v1/drafts/${created.id}`, headers: other,
      ...(method === 'PATCH' ? { payload: { body: 'Cannot overwrite' } } : {}) });
    assert.equal(response.statusCode, 404);
  }
  assert.equal((await app.inject({ url: `/v1/drafts/${created.id}`, headers: owner })).json().body, created.body);
});

test('invalid input, unexpected fields, invalid status and malformed JSON are rejected', async t => {
  const app = await buildApp({ startups: demoStartups, databasePath: ':memory:' });
  t.after(() => app.close());
  const headers = await session(app);
  for (const payload of [
    { ...profile, skills: [] }, { ...profile, name: '   ' },
    { ...profile, inventedField: 'reject me' }, { ...profile, name: 'a'.repeat(101) },
  ]) {
    const response = await app.inject({ method: 'PUT', url: '/v1/profile', headers, payload });
    assert.equal(response.statusCode, 400);
    assert.equal(response.json().error.code, 'VALIDATION_ERROR');
  }
  await saveProfile(app, headers);
  const created = await draft(app, headers);
  for (const payload of [{}, { status: 'sent' }, { generator: 'ai' }, { body: '  ' }]) {
    assert.equal((await app.inject({ method: 'PATCH', url: `/v1/drafts/${created.id}`, headers, payload })).statusCode, 400);
  }
  assert.equal((await app.inject({ url: '/v1/matches?limit=999', headers })).statusCode, 400);
  assert.equal((await app.inject({ url: '/v1/startups?unexpected=1' })).statusCode, 400);
  const malformed = await app.inject({ method: 'PUT', url: '/v1/profile',
    headers: { ...headers, 'content-type': 'application/json' }, payload: '{broken' });
  assert.equal(malformed.statusCode, 400);
});

test('filters exclude wrong locations; aliases and duplicate skills do not distort scores', () => {
  const ranked = rankStartups(profile, demoStartups, { location: 'Bangalore' });
  assert.equal(ranked.length, 1);
  assert.equal(ranked[0]?.startup.id, 'demo-payments');
  assert.deepEqual(rankStartups(profile, demoStartups, { location: 'Stanford' }), []);
  assert.deepEqual(rankStartups(profile, demoStartups, { sector: 'Healthcare' }), []);
  const startup = demoStartups[0]!;
  const aliasProfile = { ...profile, skills: ['node', 'Node.js', 'TypeScript', 'Postgres'] };
  assert.equal(scoreStartup(aliasProfile, startup).score, scoreStartup(profile, startup).score);
  const unrelated = { ...profile, skills: ['Rust'], interests: [], targetRoles: [], preferredLocations: [], projects: [] };
  assert.deepEqual(rankStartups(unrelated, demoStartups, {}), []);
  assert.equal(scoreStartup({ ...unrelated, skills: ['Node.js'] }, startup).score, 100);
});

test('unknown startup and mismatched founder fail without creating a draft', async t => {
  const app = await buildApp({ startups: demoStartups, databasePath: ':memory:' });
  t.after(() => app.close());
  const headers = await session(app);
  await saveProfile(app, headers);
  for (const payload of [
    { startupId: 'missing', founderId: 'missing' },
    { startupId: 'demo-payments', founderId: 'demo-founder-careers' },
  ]) {
    assert.equal((await app.inject({ method: 'POST', url: '/v1/drafts', headers, payload })).statusCode, 404);
  }
  assert.equal((await app.inject({ url: '/v1/drafts', headers })).json().drafts.length, 0);
});

test('profiles and edits survive restart; session deletion removes stored data', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'proofr-test-'));
  const databasePath = join(dir, 'test.sqlite');
  let app = await buildApp({ startups: demoStartups, databasePath });
  try {
    const headers = await session(app);
    await saveProfile(app, headers);
    const created = await draft(app, headers);
    await app.inject({ method: 'PATCH', url: `/v1/drafts/${created.id}`, headers,
      payload: { subject: 'Persist this edit', status: 'reviewed' } });
    await app.close();
    app = await buildApp({ startups: demoStartups, databasePath });
    assert.equal((await app.inject({ url: '/v1/profile', headers })).json().name, profile.name);
    const saved = (await app.inject({ url: `/v1/drafts/${created.id}`, headers })).json();
    assert.equal(saved.subject, 'Persist this edit');
    assert.equal(saved.status, 'reviewed');
    assert.equal((await app.inject({ method: 'DELETE', url: '/v1/session', headers })).statusCode, 204);
    assert.equal((await app.inject({ url: '/v1/profile', headers })).statusCode, 401);
    const db = new DatabaseSync(databasePath);
    try {
      assert.equal(db.prepare('SELECT COUNT(*) AS n FROM profiles').get()?.n, 0);
      assert.equal(db.prepare('SELECT COUNT(*) AS n FROM drafts').get()?.n, 0);
    } finally { db.close(); }
  } finally {
    await app.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('expired sessions are rejected and their data is removed at startup', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'proofr-expiry-'));
  const databasePath = join(dir, 'test.sqlite');
  let app = await buildApp({ startups: demoStartups, databasePath });
  try {
    const headers = await session(app);
    await saveProfile(app, headers);
    await draft(app, headers);
    await app.close();
    const db = new DatabaseSync(databasePath);
    db.prepare('UPDATE sessions SET expires_at = ?').run(Date.now() - 1000);
    db.close();
    app = await buildApp({ startups: demoStartups, databasePath });
    assert.equal((await app.inject({ url: '/v1/profile', headers })).statusCode, 401);
    const check = new DatabaseSync(databasePath);
    try {
      assert.equal(check.prepare('SELECT COUNT(*) AS n FROM drafts').get()?.n, 0);
    } finally { check.close(); }
  } finally {
    await app.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('interactive docs expose request schemas and bearer auth', async t => {
  const app = await buildApp({ startups: demoStartups, databasePath: ':memory:' });
  t.after(() => app.close());
  const response = await app.inject({ url: '/docs/json' });
  assert.equal(response.statusCode, 200);
  const spec = response.json();
  assert.equal(spec.components.securitySchemes.bearerAuth.scheme, 'bearer');
  assert.ok(spec.paths['/v1/profile'].put.requestBody);
  assert.equal((await app.inject({ url: '/docs/' })).statusCode, 200);
  assert.equal((await app.inject({ url: '/health' })).json().sendingEnabled, false);
});
