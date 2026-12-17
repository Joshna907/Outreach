import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Value } from '@sinclair/typebox/value';
import { FormatRegistry } from '@sinclair/typebox';
import { researchedStartups } from '../src/catalog.js';
import { StartupSchema } from '../src/schemas.js';
import { buildApp } from '../src/app.js';

FormatRegistry.Set('uri', value => { try { return ['https:', 'http:'].includes(new URL(value).protocol); } catch { return false; } });
FormatRegistry.Set('email', value => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value));

test('real catalog has attributable contact evidence and no invented email addresses', () => {
  assert.equal(researchedStartups.length, 10);
  const founders = researchedStartups.flatMap(s => s.founders);
  assert.equal(founders.length, 12);
  assert.equal(founders.filter(f => f.email).length, 5);
  assert.ok(new Set(researchedStartups.map(company => company.sector)).size >= 5);
  for (const company of researchedStartups) {
    // Formats are also checked by the API's schemas; structural check here avoids a global format registry.
    assert.equal(Value.Check(StartupSchema, company), true);
    assert.equal(company.isDemo, false);
    assert.ok(company.sources.length >= 3);
    assert.ok(company.skillEvidenceNote);
    for (const founder of company.founders) {
      assert.equal(founder.mailboxStatus, 'not_checked');
      assert.ok(founder.emailNote);
      assert.equal(founder.emailStatus, founder.email ? 'published' : 'unknown');
      assert.equal(Boolean(founder.emailSource), Boolean(founder.email));
    }
  }
});

test('default API ranks real companies and creates sourced drafts without sending', async t => {
  let testNow = Date.now();
  t.mock.method(Date, 'now', () => testNow);
  const app = await buildApp({ databasePath: ':memory:', ai: { enabled: false } });
  t.after(() => app.close());
  const companies = await app.inject({ url: '/v1/startups' });
  assert.equal(companies.statusCode, 200);
  assert.equal(companies.json().startups.length, 10);
  assert.equal(companies.json().dataset, 'researched');
  const report = await app.inject({ url: '/v1/research' });
  assert.equal(report.statusCode, 200);
  assert.equal(report.json().summary.mailboxVerified, 0);
  assert.equal(report.json().summary.publishedAddresses, 5);
  assert.ok(companies.json().startups.every((s: { isDemo: boolean }) => !s.isDemo));
  const token = (await app.inject({ method: 'POST', url: '/v1/sessions' })).json().token;
  const headers = { authorization: `Bearer ${token}` };
  await app.inject({ method: 'PUT', url: '/v1/profile', headers, payload: {
    name: 'Catalog Test', headline: 'I build backend integrations.', skills: ['Node.js'],
    interests: ['payments'], targetRoles: ['Backend Engineer'], preferredLocations: ['Bengaluru'],
    projects: [{ name: 'Queue Demo', summary: 'Built a local task queue.', skills: ['Node.js'] }],
  } });
  const matches = (await app.inject({ url: '/v1/matches', headers })).json().matches;
  assert.equal(matches[0].startup.id, 'razorpay');
  let generated = 0;
  for (const company of researchedStartups) for (const founder of company.founders) {
    if (generated++ === 10) testNow += 60_001; // Respect the ten-draft/minute route limit.
    const response = await app.inject({ method: 'POST', url: '/v1/drafts', headers,
      payload: { startupId: company.id, founderId: founder.id, generationMode: 'template' } });
    assert.equal(response.statusCode, 201);
    const draft = response.json();
    assert.equal(draft.isDemo, false);
    assert.equal(draft.recipientEmail, founder.email);
    assert.equal(draft.mailboxStatus, 'not_checked');
    assert.ok(draft.evidence.some((e: { sourceUrl: string }) => e.sourceUrl === company.sources[0]!.url));
    assert.ok(draft.body.includes(founder.name));
  }
  assert.equal((await app.inject({ method: 'POST', url: '/v1/send', headers })).statusCode, 404);
});
