import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { request } from 'node:http';
import { test } from 'node:test';
import { buildApp } from '../src/app.js';
import { Store } from '../src/store.js';
import { ApiError } from '../src/errors.js';
import { createDraft } from '../src/drafting.js';
import { demoStartups } from '../src/fixtures.js';
import type { Profile } from '../src/schemas.js';
import { multipartBody, pdfFixture } from './pdf-fixture.js';

const profile: Profile = { name: 'Limit Test', headline: 'I build backend tools.', skills: ['Node.js'], interests: [], targetRoles: [], preferredLocations: [], projects: [], updatedAt: '2026-12-07T00:00:00Z' };
const ownerFor = (token: string) => createHash('sha256').update(token).digest('hex');

test('workspace count limits reject new drafts, preserve edits, and deletion frees capacity', async t => {
  const app = await buildApp({ databasePath: ':memory:', startups: demoStartups, storage: { maxDrafts: 2 } });
  t.after(() => app.close());
  const session = (await app.inject({ method: 'POST', url: '/v1/sessions', payload: {} })).json();
  const headers = { authorization: `Bearer ${session.token}` };
  const { updatedAt: _date, ...input } = profile;
  await app.inject({ method: 'PUT', url: '/v1/profile', headers, payload: input });
  const make = () => app.inject({ method: 'POST', url: '/v1/drafts', headers, payload: { startupId: 'demo-payments', founderId: 'demo-founder-payments', generationMode: 'template' } });
  const first = await make();
  assert.equal(first.statusCode, 201);
  assert.equal((await make()).statusCode, 201);
  const rejected = await make();
  assert.equal(rejected.statusCode, 409);
  assert.equal(rejected.json().error.code, 'WORKSPACE_DRAFT_LIMIT');
  assert.equal((await app.inject({ method: 'PATCH', url: `/v1/drafts/${first.json().id}`, headers, payload: { subject: 'Allowed edit at count limit' } })).statusCode, 200);
  assert.equal((await app.inject({ method: 'DELETE', url: `/v1/drafts/${first.json().id}`, headers })).statusCode, 204);
  assert.equal((await make()).statusCode, 201);
});

test('workspace byte limit counts UTF-8 bytes, preserves old data and does not affect another owner', () => {
  const original = { ...profile, headline: 'é'.repeat(50) };
  const store = new Store(':memory:', { maxWorkspaceBytes: Buffer.byteLength(JSON.stringify(original)) + 10 });
  try {
    const owner = ownerFor(store.createSession().token);
    const other = ownerFor(store.createSession().token);
    store.saveProfile(owner, original);
    assert.throws(() => store.saveProfile(owner, { ...original, headline: 'é'.repeat(70) }), error => error instanceof ApiError && error.code === 'WORKSPACE_STORAGE_LIMIT');
    assert.deepEqual(store.getProfile(owner), original);
    store.saveProfile(other, profile);
    assert.deepEqual(store.getProfile(other), profile);
  } finally { store.close(); }
});

test('scheduled cleanup cascades expired profiles and drafts without authentication or restart', async t => {
  const store = new Store(':memory:', { cleanupIntervalMs: 5 });
  try {
    const expiredOwner = ownerFor(store.createSession().token);
    store.saveProfile(expiredOwner, profile);
    store.saveDraft(expiredOwner, createDraft(profile, demoStartups[0]!, demoStartups[0]!.founders[0]!));
    const future = Date.now() + 8 * 24 * 60 * 60 * 1000;
    t.mock.method(Date, 'now', () => future);
    const activeOwner = ownerFor(store.createSession().token);
    store.saveProfile(activeOwner, profile);
    await new Promise(resolve => setTimeout(resolve, 30));
    assert.equal(store.getProfile(expiredOwner), undefined);
    assert.deepEqual(store.listDrafts(expiredOwner, 10, 0), []);
    assert.deepEqual(store.getProfile(activeOwner), profile);
  } finally { store.close(); }
});

async function uploadApp(options: { uploadTimeoutMs: number; uploadIdleTimeoutMs: number }) {
  const app = await buildApp({ databasePath: ':memory:', ...options });
  const tokens: string[] = [];
  for (let i = 0; i < 3; i++) tokens.push((await app.inject({ method: 'POST', url: '/v1/sessions', payload: {} })).json().token);
  await app.listen({ host: '127.0.0.1', port: 0 });
  const address = app.server.address();
  assert.ok(address && typeof address !== 'string');
  return { app, port: address.port, tokens };
}

function stalledUpload(port: number, token: string) {
  let req: ReturnType<typeof request>;
  const response = new Promise<{ status: number; body: string }>((resolve, reject) => {
    req = request({ hostname: '127.0.0.1', port, path: '/v1/resume/extract', method: 'POST', headers: {
      authorization: `Bearer ${token}`, 'content-type': 'multipart/form-data; boundary=LimitBoundary',
    } }, res => {
      let body = '';
      res.on('data', chunk => { body += chunk; });
      res.on('end', () => resolve({ status: res.statusCode!, body }));
      res.on('error', reject);
    });
    req.on('error', reject);
    req.write('--LimitBoundary\r\nContent-Disposition: form-data; name="file"; filename="test.pdf"\r\nContent-Type: application/pdf\r\n\r\n%PDF-1.4\n');
  });
  return { req: req!, response };
}

test('idle uploads receive 408 and release both slots for a valid PDF', async () => {
  const { app, port, tokens } = await uploadApp({ uploadTimeoutMs: 2000, uploadIdleTimeoutMs: 200 });
  const stalled = [stalledUpload(port, tokens[0]!), stalledUpload(port, tokens[1]!)];
  try {
    const results = await Promise.all(stalled.map(upload => upload.response));
    for (const result of results) {
      assert.equal(result.status, 408);
      assert.equal(JSON.parse(result.body).error.code, 'PDF_UPLOAD_TIMEOUT');
    }
    const valid = multipartBody([{ data: pdfFixture(['Limit Test', 'TypeScript Node.js backend engineer']) }]);
    const response = await app.inject({ method: 'POST', url: '/v1/resume/extract', headers: {
      authorization: `Bearer ${tokens[2]}`, 'content-type': valid.contentType,
    }, payload: valid.payload });
    assert.equal(response.statusCode, 200, response.body);
  } finally {
    for (const upload of stalled) upload.req.destroy();
    app.server.closeAllConnections();
    await app.close();
  }
});

test('absolute upload deadline stops clients even when they keep sending data', async () => {
  const { app, port, tokens } = await uploadApp({ uploadTimeoutMs: 250, uploadIdleTimeoutMs: 2000 });
  const upload = stalledUpload(port, tokens[0]!);
  const timer = setInterval(() => upload.req.write('progress'), 25);
  try {
    const result = await upload.response;
    assert.equal(result.status, 408);
    assert.equal(JSON.parse(result.body).error.code, 'PDF_UPLOAD_TIMEOUT');
  } finally {
    clearInterval(timer); upload.req.destroy();
    app.server.closeAllConnections(); await app.close();
  }
});
