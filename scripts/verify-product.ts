import { loadEnvFile } from 'node:process';
import { existsSync } from 'node:fs';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { buildApp } from '../src/app.js';
import { openStore, databaseOptionsFromEnv } from '../src/storage.js';
import { createBudgetedGroqFetcher, budgetFromEnv } from '../src/groq.js';

// In-memory verification. Uses a fictional candidate, sourced companies, and no sending.
if (existsSync('.env')) loadEnvFile('.env');
const ledger = await openStore(databaseOptionsFromEnv(process.env));
const app = await buildApp({ databasePath: ':memory:', ai: { enabled: true, timeoutMs: 120_000, fetcher: createBudgetedGroqFetcher(ledger, budgetFromEnv(process.env)) } });
try {
  const check = async (url: string, method: 'GET' | 'POST' | 'PUT' | 'PATCH' = 'GET', payload?: unknown, token?: string) => {
    const r = await app.inject({ url, method, ...(payload ? { payload: payload as Record<string, unknown> } : {}), ...(token ? { headers: { authorization: `Bearer ${token}` } } : {}) });
    assert.ok(r.statusCode >= 200 && r.statusCode < 300, `${method} ${url}: ${r.body}`);
    return r.json();
  };
  const token = (await check('/v1/sessions', 'POST')).token;
  await check('/v1/profile', 'PUT', {
    name: 'Demo Candidate', headline: 'I build backend tools with Node.js and TypeScript.',
    skills: ['Node.js', 'TypeScript', 'PostgreSQL'], interests: ['payments', 'automation'],
    targetRoles: ['Backend Engineer'], preferredLocations: ['Bengaluru'],
    projects: [{ name: 'Task Queue', summary: 'Built a task queue for a personal workflow automation project.', skills: ['Node.js', 'PostgreSQL'] }],
  }, token);
  const companies = (await check('/v1/startups')).startups;
  assert.equal(companies.length, 10);
  const matches = (await check('/v1/matches', 'GET', undefined, token)).matches;
  assert.ok(matches.length);
  const report = await check('/v1/research');
  assert.equal(report.summary.publishedAddresses, 5);
  const ai = await check('/v1/ai/status');
  assert.equal(ai.available, true, 'Configure the selected backend inference provider first.');
  const draft = await check('/v1/drafts', 'POST', { startupId: 'razorpay', founderId: 'shashank-kumar', generationMode: 'ai', externalAiConsent: true }, token);
  assert.equal(draft.generator, 'ai');
  assert.equal(draft.generation.fallbackReason, null);
  assert.equal(draft.recipientEmail, 'shashank@razorpay.com');
  assert.equal(draft.mailboxStatus, 'not_checked');
  await check(`/v1/drafts/${draft.id}`, 'PATCH', { subject: 'Reviewed integration introduction', status: 'reviewed' }, token);
  const saved = await check(`/v1/drafts/${draft.id}`, 'GET', undefined, token);
  assert.equal(saved.status, 'reviewed');
  assert.equal((await check('/v1/drafts', 'GET', undefined, token)).drafts.length, 1);
  const other = (await check('/v1/sessions', 'POST')).token;
  assert.equal((await app.inject({ url: `/v1/drafts/${draft.id}`, headers: { authorization: `Bearer ${other}` } })).statusCode, 404);
  assert.equal((await app.inject({ method: 'POST', url: '/v1/send', headers: { authorization: `Bearer ${token}` } })).statusCode, 404);
  const evidence = { checkedAt: new Date().toISOString(), companies: companies.map((s: { name: string }) => s.name),
    matchCount: matches.length, ai: draft.generation, workflow: ['profile', 'matching', 'sourced founder', 'strict backend AI', 'edit', 'review', 'save', 'list', 'session isolation'],
    sendingEnabled: false, database: 'in-memory; no user data changed', sampleDraft: { subject: draft.subject, body: draft.body, warnings: draft.warnings } };
  await mkdir(new URL('../submission/', import.meta.url), { recursive: true });
  await writeFile(new URL('../submission/verification.json', import.meta.url), JSON.stringify(evidence, null, 2) + '\n');
  console.log(JSON.stringify(evidence, null, 2));
} finally { await app.close(); await ledger.close(); }
