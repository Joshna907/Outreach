import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { RemoteStore } from '../src/remote-store.js';
import { databaseOptionsFromEnv, openStore } from '../src/storage.js';
import { buildApp } from '../src/app.js';
import { ApiError } from '../src/errors.js';
import { demoStartups } from '../src/fixtures.js';
import { createDraft } from '../src/drafting.js';
import type { Profile } from '../src/schemas.js';
import type { Client } from '@libsql/client';
import type { StoreOptions } from '../src/store.js';
import { sqliteTestClient } from './sqlite-client.js';
import { Store } from '../src/store.js';
import { migrateSqlite } from '../src/storage-migration.js';

const profile: Profile = { name: 'Storage Test', headline: 'I build backend tools.', skills: ['Node.js'], interests: [], targetRoles: [], preferredLocations: [], projects: [], updatedAt: '2026-12-16T00:00:00Z' };
const makeDraft = () => createDraft(profile, demoStartups[0]!, demoStartups[0]!.founders[0]!);
const hasCode = (code: string) => (error: unknown) => error instanceof ApiError && error.code === code;

// Exercise real SQLite SQL/transactions through an asynchronous test adapter.
// These tests do not claim to contact a hosted Turso account; verify:storage does.
test('remote store preserves identity, profile and reviewed draft across connection replacement', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'outreach-libsql-'));
  const path = join(directory, 'database.sqlite');
  let store = await RemoteStore.open(sqliteTestClient(path));
  try {
    const session = await store.createSession();
    const owner = (await store.authenticate(session.token))!;
    const draft = { ...makeDraft(), subject: 'Saved before Render restart', status: 'reviewed' as const };
    await store.saveProfile(owner, profile);
    await store.saveDraft(owner, draft);
    await store.close();
    store = await RemoteStore.open(sqliteTestClient(path));
    assert.equal(await store.authenticate(session.token), owner);
    assert.deepEqual(await store.getProfile(owner), profile);
    assert.deepEqual(await store.getDraft(owner, draft.id), draft);
    const other = (await store.authenticate((await store.createSession()).token))!;
    assert.equal(await store.getDraft(other, draft.id), undefined);
    assert.equal(await store.deleteDraft(other, draft.id), false);
    await assert.rejects(store.saveDraft(other, draft), hasCode('DRAFT_NOT_FOUND'));
    await store.deleteSession(owner);
    assert.equal(await store.authenticate(session.token), null);
    assert.equal(await store.getProfile(owner), undefined);
    assert.deepEqual(await store.listDrafts(owner, 20, 0), []);
    assert.ok(await store.authenticate((await store.createSession()).token));
  } finally { await store.close(); rmSync(directory, { recursive: true, force: true }); }
});

test('remote writes enforce UTF-8 byte and draft quotas transactionally without losing saved work', async () => {
  const store = await RemoteStore.open(sqliteTestClient(), {
    maxDrafts: 1, maxWorkspaceBytes: 30_000,
  });
  try {
    const owner = (await store.authenticate((await store.createSession()).token))!;
    await store.saveProfile(owner, profile);
    const draft = makeDraft();
    await store.saveDraft(owner, draft);
    await assert.rejects(store.saveDraft(owner, makeDraft()), hasCode('WORKSPACE_DRAFT_LIMIT'));
    await store.saveDraft(owner, { ...draft, subject: 'Edit at capacity' });
    assert.equal((await store.getDraft(owner, draft.id))?.subject, 'Edit at capacity');
    await assert.rejects(store.saveProfile(owner, { ...profile, headline: 'é'.repeat(15_000) }), hasCode('WORKSPACE_STORAGE_LIMIT'));
    assert.deepEqual(await store.getProfile(owner), profile);
    assert.equal(await store.deleteDraft(owner, draft.id), true);
    await store.saveDraft(owner, makeDraft());
  } finally { await store.close(); }
});

test('remote expiry removes all dependent data and rejects writes from deleted sessions', async t => {
  const client = sqliteTestClient();
  const store = await RemoteStore.open(client, { cleanupIntervalMs: 10_000 });
  try {
    const session = await store.createSession();
    const owner = (await store.authenticate(session.token))!;
    await store.saveProfile(owner, profile);
    await store.saveDraft(owner, makeDraft());
    const future = Date.now() + 8 * 24 * 60 * 60 * 1000;
    t.mock.method(Date, 'now', () => future);
    // Authentication also cleans an expired workspace immediately.
    assert.equal(await store.authenticate(session.token), null);
    assert.equal(await store.getProfile(owner), undefined);
    assert.deepEqual(await store.listDrafts(owner, 20, 0), []);
    await assert.rejects(store.saveProfile(owner, profile), hasCode('UNAUTHORIZED'));
    await assert.rejects(store.saveDraft(owner, makeDraft()), hasCode('UNAUTHORIZED'));
  } finally { await store.close(); }
});

test('Render cannot silently use local SQLite; partial or insecure configuration also fails', async () => {
  const options = databaseOptionsFromEnv({ RENDER: 'true', DATABASE_PATH: ':memory:' });
  assert.equal(options.requireRemoteStorage, true);
  await assert.rejects(buildApp({ ...options, ai: { enabled: false } }), /TURSO_DATABASE_URL and TURSO_AUTH_TOKEN/);
  for (const config of [
    { databaseUrl: 'libsql://example.turso.io' },
    { databaseAuthToken: 'secret' },
    { databaseUrl: 'file:local.sqlite', databaseAuthToken: 'secret' },
    { databaseUrl: 'http://example.turso.io', databaseAuthToken: 'secret' },
    { databaseUrl: 'https://user:secret@example.turso.io', databaseAuthToken: 'secret' },
  ]) await assert.rejects(openStore(config), /TURSO_/);
  assert.equal(databaseOptionsFromEnv({ REQUIRE_REMOTE_STORAGE: 'true' }).requireRemoteStorage, true);
});

test('HTTP database failures expose no credential and never fall back to a local database', async t => {
  const calls: { url: string; authorization: string | null; redirect?: RequestRedirect }[] = [];
  t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
    calls.push({ url, authorization: new Headers(init.headers).get('authorization'), redirect: init.redirect });
    return new Response('deliberate upstream failure containing private-token', { status: 401 });
  });
  await assert.rejects(openStore({
    databasePath: ':memory:', databaseUrl: 'libsql://example.turso.io', databaseAuthToken: 'private-token',
  }), (error: unknown) => hasCode('STORAGE_UNAVAILABLE')(error) && !String(error).includes('private-token'));
  assert.ok(calls.length > 0);
  assert.ok(calls.every(call => call.url.startsWith('https://example.turso.io/')));
  assert.ok(calls.every(call => call.authorization === 'Bearer private-token' && call.redirect === 'error'));
});

test('remote-backed browser API awaits saved writes and restores the same cookie after app replacement', async t => {
  const directory = mkdtempSync(join(tmpdir(), 'outreach-remote-api-'));
  const path = join(directory, 'database.sqlite');
  const actualOpen = RemoteStore.open;
  t.mock.method(RemoteStore, 'open', async (networkClient: Client, options: StoreOptions) => {
    networkClient.close();
    return actualOpen.call(RemoteStore, sqliteTestClient(path), options);
  });
  const options = { databaseUrl: 'libsql://example.turso.io', databaseAuthToken: 'test-only', startups: demoStartups, ai: { enabled: false } };
  let app = await buildApp(options);
  try {
    const created = await app.inject({ method: 'POST', url: '/v1/browser-session', payload: {} });
    assert.equal(created.statusCode, 201);
    const cookie = String(created.headers['set-cookie']).split(';')[0]!;
    const headers = { cookie, 'x-csrf-token': created.json().csrfToken };
    const { updatedAt: _updatedAt, ...input } = profile;
    assert.equal((await app.inject({ method: 'PUT', url: '/v1/profile', headers, payload: input })).statusCode, 200);
    const draft = await app.inject({ method: 'POST', url: '/v1/drafts', headers, payload: { startupId: 'demo-payments', founderId: 'demo-founder-payments', generationMode: 'template' } });
    assert.equal(draft.statusCode, 201, draft.body);
    const draftUrl = `/v1/drafts/${draft.json().id}`;
    assert.equal((await app.inject({ method: 'PATCH', url: draftUrl, headers, payload: { subject: 'Preserved edit', status: 'reviewed' } })).statusCode, 200);
    await app.close();
    app = await buildApp(options);
    assert.equal((await app.inject({ url: '/v1/browser-session', headers: { cookie } })).statusCode, 200);
    assert.equal((await app.inject({ url: '/v1/profile', headers: { cookie } })).json().name, profile.name);
    const restored = await app.inject({ url: draftUrl, headers: { cookie } });
    assert.equal(restored.json().subject, 'Preserved edit');
    assert.equal(restored.json().status, 'reviewed');
    assert.equal((await app.inject({ url: '/v1/matches', headers: { cookie } })).statusCode, 200);
    assert.equal((await app.inject({ method: 'DELETE', url: '/v1/session', headers })).statusCode, 204);
    assert.equal((await app.inject({ url: draftUrl, headers: { cookie } })).statusCode, 401);
  } finally { await app.close(); rmSync(directory, { recursive: true, force: true }); }
});

test('legacy import preserves tokens and edited drafts, leaves source unchanged and refuses a nonempty destination', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'outreach-migration-'));
  const path = join(directory, 'legacy.sqlite');
  const legacy = new Store(path);
  const session = legacy.createSession();
  const owner = legacy.authenticate(session.token)!;
  legacy.saveProfile(owner, profile);
  const draft = { ...makeDraft(), subject: 'Legacy saved edit', status: 'reviewed' as const };
  legacy.saveDraft(owner, draft);
  legacy.close();
  const client = sqliteTestClient();
  const store = await RemoteStore.open(client);
  try {
    assert.deepEqual(await migrateSqlite(path, client), { sessions: 1, profiles: 1, drafts: 1 });
    assert.equal(await store.authenticate(session.token), owner);
    assert.deepEqual(await store.getProfile(owner), profile);
    assert.deepEqual(await store.getDraft(owner, draft.id), draft);
    await assert.rejects(migrateSqlite(path, client), /empty destination/);
    assert.deepEqual(await store.getDraft(owner, draft.id), draft);
    const unchanged = new Store(path);
    try { assert.deepEqual(unchanged.getDraft(owner, draft.id), draft); }
    finally { unchanged.close(); }
  } finally { await store.close(); rmSync(directory, { recursive: true, force: true }); }
});
