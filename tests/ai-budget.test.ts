import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { Store } from '../src/store.js';
import { RemoteStore } from '../src/remote-store.js';
import { sqliteTestClient } from './sqlite-client.js';
import { createBudgetedGroqFetcher, budgetFromEnv, GROQ_API_BASE } from '../src/groq.js';
import { buildApp } from '../src/app.js';

const url = `${GROQ_API_BASE}/v1/chat/completions`;
const init = { body: JSON.stringify({ messages: [{ role: 'user', content: 'Test' }] }) };
for (const remote of [false, true]) test(`${remote ? 'remote' : 'local'} ledger protects rolling request/token minute/day limits`, async t => {
  const ledger = remote ? await RemoteStore.open(sqliteTestClient()) : new Store(':memory:');
  t.after(() => ledger.close());
  const now = Date.now();
  let clock = now;
  t.mock.method(Date, 'now', () => clock);
  const limits = { rpm: 2, rpd: 3, tpm: 100, tpd: 120 };
  assert.equal((await ledger.reserveAiBudget(50, limits)).allowed, true);
  assert.equal((await ledger.reserveAiBudget(50, limits)).allowed, true);
  assert.equal((await ledger.reserveAiBudget(1, limits)).allowed, false);
  clock += 60_001;
  assert.equal((await ledger.reserveAiBudget(21, limits)).allowed, false); // daily tokens
  assert.equal((await ledger.reserveAiBudget(20, limits)).allowed, true);
  assert.equal((await ledger.reserveAiBudget(1, limits)).allowed, false); // daily requests/tokens
  clock += 86_400_001;
  assert.equal((await ledger.reserveAiBudget(1, limits)).allowed, true);
});

test('shared budget survives replacement and concurrent independent clients cannot overspend', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'outreach-budget-'));
  const path = join(directory, 'quota.sqlite');
  let first = new Store(path);
  let second = new Store(path);
  const limits = { rpm: 1, rpd: 2, tpm: 100, tpd: 200 };
  try {
    const results = await Promise.all([first.reserveAiBudget(10, limits), second.reserveAiBudget(10, limits)]);
    assert.equal(results.filter(result => result.allowed).length, 1);
    first.close(); second.close();
    first = new Store(path); second = new Store(path);
    assert.equal(first.reserveAiBudget(10, limits).allowed, false);
    first.pauseAiBudget(Date.now() + 120_000);
    assert.ok(second.reserveAiBudget(10, limits).retryAfterSeconds >= 120);
  } finally { first.close(); second.close(); rmSync(directory, { recursive: true, force: true }); }
});

test('provider cooldown is shared; long Retry-After never starts a retry storm', async t => {
  const ledger = new Store(':memory:'); t.after(() => ledger.close());
  let calls = 0;
  const transport = async () => { calls++; return new Response('', { status: 429, headers: { 'retry-after': '120' } }); };
  const a = createBudgetedGroqFetcher(ledger, undefined, transport);
  const b = createBudgetedGroqFetcher(ledger, undefined, transport);
  assert.equal((await a(url, init)).status, 429);
  const blocked = await b(url, init);
  assert.equal(blocked.status, 429);
  assert.ok(Number(blocked.headers.get('retry-after')) >= 120);
  assert.equal(calls, 1);
});

test('transient retry is bounded and each attempted call consumes a request reservation', async t => {
  const ledger = new Store(':memory:'); t.after(() => ledger.close());
  let calls = 0;
  const limits = { rpm: 2, rpd: 2, tpm: 20_000, tpd: 20_000 };
  const fetcher = createBudgetedGroqFetcher(ledger, limits, async () => { calls++; return new Response('', { status: 503 }); });
  assert.equal((await fetcher(url, init)).status, 503);
  assert.equal(calls, 2);
  assert.equal((await fetcher(url, init)).status, 429);
  assert.equal(calls, 2);
});

test('oversized context and aborted calls make no provider request; invalid limits fail configuration', async t => {
  const ledger = new Store(':memory:'); t.after(() => ledger.close());
  let calls = 0;
  const fetcher = createBudgetedGroqFetcher(ledger, undefined, async () => { calls++; return Response.json({}); });
  assert.equal((await fetcher(url, { body: JSON.stringify({ messages: ['x'.repeat(10_000)] }) })).status, 413);
  await assert.rejects(fetcher(url, { ...init, signal: AbortSignal.abort() }));
  assert.equal(calls, 0);
  assert.throws(() => budgetFromEnv({ GROQ_BUDGET_RPM: '0' }), /GROQ_BUDGET_RPM/);
  assert.throws(() => budgetFromEnv({ GROQ_BUDGET_RPD: '9999' }), /GROQ_BUDGET_RPD/);
});

test('different workspaces receive shared quota feedback, Retry-After and explicit template fallback', async t => {
  const now = Date.now();
  t.mock.method(Date, 'now', () => now);
  const ledger = new Store(':memory:'); t.after(() => ledger.close());
  await ledger.pauseAiBudget(Date.now() + 120_000);
  const app = await buildApp({ databasePath: ':memory:', ai: { enabled: true, fetcher: createBudgetedGroqFetcher(ledger, undefined, async () => { throw new Error('Must not reach provider'); }) } });
  t.after(() => app.close());
  for (let index = 0; index < 2; index++) {
    const session = (await app.inject({ method: 'POST', url: '/v1/sessions', payload: {} })).json();
    const headers = { authorization: `Bearer ${session.token}` };
    await app.inject({ method: 'PUT', url: '/v1/profile', headers, payload: { name: 'Quota Test', headline: 'I build tools.', skills: ['Node.js'], interests: [], targetRoles: [], preferredLocations: [], projects: [] } });
    const payload = { startupId: 'razorpay', founderId: 'shashank-kumar', externalAiConsent: true, generationMode: 'ai' };
    const response = await app.inject({ method: 'POST', url: '/v1/drafts', headers, payload });
    assert.equal(response.statusCode, 429, response.body);
    assert.equal(response.json().error.code, 'AI_QUOTA_EXCEEDED');
    assert.ok(Number(response.headers['retry-after']) >= 120);
    const fallback = await app.inject({ method: 'POST', url: '/v1/drafts', headers, payload: { ...payload, generationMode: 'auto' } });
    assert.equal(fallback.statusCode, 201);
    assert.equal(fallback.json().generation.fallbackReason, 'quota_exceeded');
    assert.equal(fallback.json().generator, 'template');
  }
});
