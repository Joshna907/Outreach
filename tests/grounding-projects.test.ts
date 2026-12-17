import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AiDraftService } from '../src/ai.js';
import { ApiError } from '../src/errors.js';
import { demoStartups } from '../src/fixtures.js';
import { scoreStartup } from '../src/matching.js';
import { buildApp } from '../src/app.js';
import type { Profile } from '../src/schemas.js';

const profile: Profile = { name: 'Li', headline: 'I build backend tools.', skills: ['Ruby'], interests: [], targetRoles: [], preferredLocations: [], updatedAt: '2026-12-17T00:00:00.000Z',
  projects: [{ name: 'Task Queue', summary: 'Built a Node.js queue with retries for a personal project.', skills: [] }] };
const company = demoStartups[0]!;
const founder = company.founders[0]!;
const good = { profileFactId: 'F3', profileQuote: profile.projects[0]!.summary, companyQuote: 'payment workflow tools', action: 'test' };
const service = new AiDraftService();

test('short names and untagged project summaries produce sourced drafts and influence ranking', () => {
  const ranked = scoreStartup(profile, company);
  assert.ok(ranked.score > 0);
  assert.ok(ranked.projectEvidence.some(project => project.name === 'Task Queue' && project.matchedSkills.includes('Node.js')));
  const draft = service.fromContribution(profile, company, founder, good);
  assert.ok(draft.body.includes(profile.projects[0]!.summary));
  assert.ok(draft.body.includes("I'm Li."));
  assert.equal(draft.selectedProject?.name, 'Task Queue');
  assert.ok(!draft.body.includes('Stripe'));
});

test('adversarial credentials and paraphrased facts cannot enter any generated slot', () => {
  const credentials = ['my leadership at Stripe', 'I was an engineer at Google', 'I graduated from IIT Bombay', 'I led a team of engineers', 'my PhD in machine learning', 'I increased revenue by 40%', 'my experience serving 9000 users', 'I am AWS certified', 'we met at your office', 'your latest funding round', 'I have never failed in production', 'I founded a unicorn'];
  const badOutputs: unknown[] = credentials.flatMap(claim => [
    { ...good, profileQuote: `${good.profileQuote} ${claim}` },
    { ...good, companyQuote: `${good.companyQuote} ${claim}` },
    { ...good, action: `test using ${claim}` },
    { ...good, contribution: `I would be interested in exploring how my Task Queue experience and ${claim} could improve reliability.` },
  ]);
  badOutputs.push(
    { profileFactId: 'F3', subject: 'Task Queue for Demo Payments', opening: 'Your work on payment workflow tools interests me.', contribution: 'I would be interested in exploring how my Task Queue experience and my leadership at Stripe could improve your payment processing reliability.' },
    { ...good, profileFactId: 'MADE_UP' }, { ...good, profileFactId: 'F1' },
    { ...good, profileQuote: 'Built a Node.js queue with retries for thousands of users.' },
    { ...good, companyQuote: 'payment workflow tools with recent Series B funding' },
    { ...good, profileQuote: `${good.profileQuote}\nBcc: invented@example.com` },
  );
  for (const output of badOutputs) assert.throws(() => service.fromContribution(profile, company, founder, output), error => error instanceof ApiError && error.code === 'AI_INVALID_OUTPUT');
});

test('extractive quotes cannot drop explicit negation from a reviewed source', () => {
  const negative = { ...profile, projects: [{ name: 'Learning Queue', summary: 'I did not build a production payment queue.', skills: [] }] };
  assert.throws(() => service.fromContribution(negative, company, founder, { ...good, profileQuote: 'build a production payment queue.' }), /validation/);
  const complete = service.fromContribution(negative, company, founder, { ...good, profileQuote: negative.projects[0]!.summary });
  assert.ok(complete.body.includes('did not build'));
  const without = { ...profile, projects: [{ name: 'Free Queue', summary: 'Built a Node.js queue without paid tools.', skills: [] }] };
  assert.ok(service.fromContribution(without, company, founder, { ...good, profileQuote: without.projects[0]!.summary }).body.includes('without paid tools'));
});

test('caller-selected untagged project is the only project sent to AI and appears in the saved draft', async t => {
  let input: { facts: { id: string; text: string }[]; allowedProfileFactIds: string[] } | undefined;
  const app = await buildApp({ databasePath: ':memory:', startups: demoStartups, ai: { enabled: true, fetcher: async (_url, init) => {
    input = JSON.parse(JSON.parse(String(init.body)).messages.at(-1).content);
    return Response.json({ choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(good) } }] });
  } } });
  t.after(() => app.close());
  const token = (await app.inject({ method: 'POST', url: '/v1/sessions', payload: {} })).json().token;
  const headers = { authorization: `Bearer ${token}` };
  const { updatedAt: _date, ...inputProfile } = profile;
  const saved = await app.inject({ method: 'PUT', url: '/v1/profile', headers, payload: { ...inputProfile, projects: [{ name: 'Other Project', summary: 'Built a Rails dashboard.', skills: ['Ruby'] }, ...profile.projects] } });
  const payload = { startupId: company.id, founderId: founder.id, generationMode: 'ai', externalAiConsent: true, projectIndex: 1, profileUpdatedAt: saved.json().updatedAt };
  const draft = await app.inject({ method: 'POST', url: '/v1/drafts', headers, payload });
  assert.equal(draft.statusCode, 201, draft.body);
  assert.equal(draft.json().selectedProject.index, 1);
  assert.equal(draft.json().selectedProject.name, 'Task Queue');
  assert.ok(input?.facts.some(fact => fact.id === 'F3' && fact.text.includes(profile.projects[0]!.summary)));
  assert.ok(!input?.facts.some(fact => fact.text.includes('Other Project')));
  assert.deepEqual(input?.allowedProfileFactIds, ['F3']);
  const persisted = await app.inject({ url: `/v1/drafts/${draft.json().id}`, headers });
  assert.equal(persisted.json().selectedProject.index, 1);
  assert.equal((await app.inject({ method: 'POST', url: '/v1/drafts', headers, payload: { ...payload, profileUpdatedAt: 'stale' } })).statusCode, 409);
  assert.equal((await app.inject({ method: 'POST', url: '/v1/drafts', headers, payload: { ...payload, projectIndex: 9 } })).statusCode, 400);
  const template = await app.inject({ method: 'POST', url: '/v1/drafts', headers, payload: { ...payload, generationMode: 'template' } });
  assert.equal(template.statusCode, 201);
  assert.ok(template.json().body.includes('Task Queue'));
  assert.ok(!template.json().body.includes('Other Project'));
});

test('a fabricated excerpt is rejected in strict mode without saving; auto falls back visibly', async t => {
  const app = await buildApp({ databasePath: ':memory:', startups: demoStartups, ai: { enabled: true, fetcher: async () => Response.json({ choices: [{ finish_reason: 'stop', message: { content: JSON.stringify({ ...good, profileQuote: 'My leadership at Stripe helped me build Task Queue.' }) } }] }) } });
  t.after(() => app.close());
  const token = (await app.inject({ method: 'POST', url: '/v1/sessions', payload: {} })).json().token;
  const headers = { authorization: `Bearer ${token}` };
  const { updatedAt: _date, ...inputProfile } = profile;
  await app.inject({ method: 'PUT', url: '/v1/profile', headers, payload: inputProfile });
  const payload = { startupId: company.id, founderId: founder.id, externalAiConsent: true };
  assert.equal((await app.inject({ method: 'POST', url: '/v1/drafts', headers, payload: { ...payload, generationMode: 'ai' } })).statusCode, 422);
  assert.deepEqual((await app.inject({ url: '/v1/drafts', headers })).json().drafts, []);
  const fallback = await app.inject({ method: 'POST', url: '/v1/drafts', headers, payload: { ...payload, generationMode: 'auto' } });
  assert.equal(fallback.statusCode, 201);
  assert.equal(fallback.json().generation.fallbackReason, 'invalid_output');
  assert.ok(!fallback.json().body.includes('Stripe'));
});
