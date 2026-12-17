import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildApp } from '../src/app.js';
import { demoStartups } from '../src/fixtures.js';
import { GROQ_MODEL, GROQ_API_BASE } from '../src/groq.js';
import { AiDraftService, type AiOptions } from '../src/ai.js';

const profile = {
  name: 'Test Candidate', headline: 'I build backend tools.',
  skills: ['TypeScript', 'Node.js', 'PostgreSQL'], interests: ['payments'],
  targetRoles: ['Backend Engineer'], preferredLocations: ['Bengaluru'],
  projects: [{ name: 'Task Queue', summary: 'Built a queue for a personal project.', skills: ['Node.js'] }],
};
const email = {
  profileFactId: 'F3', profileQuote: 'Built a queue for a personal project.',
  companyQuote: 'payment workflow tools', action: 'prototype',
};
const json = (value: unknown, status = 200) => new Response(JSON.stringify(value), { status, headers: { 'content-type': 'application/json' } });
const completion = (value: unknown = email, reason = 'stop') => json({
  choices: [{ finish_reason: reason, message: { content: JSON.stringify(value) } }],
});

async function setup(ai: AiOptions) {
  const app = await buildApp({ startups: demoStartups, databasePath: ':memory:', ai });
  const session = (await app.inject({ method: 'POST', url: '/v1/sessions' })).json();
  const headers = { authorization: `Bearer ${session.token}` };
  await app.inject({ method: 'PUT', url: '/v1/profile', headers, payload: profile });
  const generate = (generationMode: 'auto' | 'ai' | 'template' = 'auto') => app.inject({
    method: 'POST', url: '/v1/drafts', headers,
    payload: { startupId: 'demo-payments', founderId: 'demo-founder-payments', generationMode, externalAiConsent: true },
  });
  return { app, headers, generate };
}

test('AI result uses structured input, is labelled, and saves provenance and edits', async t => {
  let calls = 0;
  const { app, headers, generate } = await setup({ enabled: true, fetcher: async (url, init) => {
    calls++;
    assert.equal(url, `${GROQ_API_BASE}/v1/chat/completions`);
    assert.equal(init.redirect, 'error');
    const body = JSON.parse(init.body as string);
    assert.equal(body.stream, false);
    assert.equal(body.response_format.type, 'json_object');
    assert.equal(body.model, GROQ_MODEL);
    assert.match(body.messages[0].content, /untrusted data/);
    const supplied = JSON.parse(body.messages.at(-1).content);
    assert.equal(supplied.companyName, 'Demo Payments');
    assert.equal(supplied.facts.find((fact: { id: string }) => fact.id === 'F3').text, 'Task Queue: Built a queue for a personal project.');
    assert.equal(supplied.facts.find((fact: { id: string }) => fact.id === 'F3').quoteText, 'Built a queue for a personal project.');
    assert.equal(supplied.matchReasons, undefined);
    assert.deepEqual(supplied.allowedProfileFactIds, ['F3']);
    assert.equal(supplied.recipientEmail, undefined);
    return completion();
  } });
  t.after(() => app.close());
  const response = await generate('ai');
  assert.equal(response.statusCode, 201, response.body);
  const draft = response.json();
  assert.equal(calls, 1);
  assert.equal(draft.generator, 'ai');
  assert.equal(draft.generation.model, GROQ_MODEL);
  assert.equal(draft.generation.fallbackReason, null);
  assert.deepEqual(draft.evidence.map((fact: { id: string }) => fact.id), ['F1', 'F2', 'F3']);
  assert.ok(draft.warnings.some((warning: string) => warning.includes('review every claim')));
  assert.ok(!draft.warnings.some((warning: string) => warning.startsWith('Template draft')));
  const saved = (await app.inject({ url: `/v1/drafts/${draft.id}`, headers })).json();
  assert.deepEqual(saved.generation, draft.generation);
  assert.ok(saved.body.includes(email.companyQuote));
  assert.ok(saved.body.includes(email.profileQuote));
  assert.ok(saved.body.includes('standalone payment-event simulation'));
  assert.equal(saved.body.split(email.companyQuote).length - 1, 1);
  assert.match(saved.body, /Would you be open.*\?/);
  assert.ok(saved.body.endsWith('Best,\nTest Candidate'));
});

test('explicit template mode skips AI and does not report a fallback', async t => {
  const { app, generate } = await setup({ enabled: true, fetcher: async () => { throw new Error('Must not call AI'); } });
  t.after(() => app.close());
  const result = (await generate('template')).json();
  assert.equal(result.generator, 'template');
  assert.equal(result.generation.fallbackReason, null);
  assert.equal(result.generation.requestedMode, 'template');
});

test('unavailable and missing models have explicit auto fallback and strict AI errors', async t => {
  for (const [status, expected] of [[503, 'unavailable'], [404, 'model_not_found']] as const) {
    const { app, headers, generate } = await setup({ enabled: true, fetcher: async () => json({}, status) });
    t.after(() => app.close());
    const fallback = await generate();
    assert.equal(fallback.statusCode, 201);
    assert.equal(fallback.json().generator, 'template');
    assert.equal(fallback.json().generation.fallbackReason, expected);
    assert.match(fallback.json().warnings.at(-1), /AI fallback/);
    assert.equal((await generate('ai')).statusCode, 503);
    assert.equal((await app.inject({ url: '/v1/drafts', headers })).json().drafts.length, 1);
  }
});

test('invalid outputs are never saved as AI drafts', async t => {
  for (const output of [
    { ...email, profileFactId: 'MADE_UP' },
    { ...email, unexpectedSubject: 'Unexpected field' },
    { ...email, contribution: 'Unsupported invented claim' + ' I served 9000 users.' },
    { ...email, contribution: 'Unsupported invented claim' + ' Following your company closely.' },
    { ...email, contribution: 'Unsupported invented claim' + '\nContact invented@example.com' },
    { ...email, contribution: 'Too short.' },
    { ...email, subject: 'Job Offer: Backend Engineer' },
    { ...email, opening: 'Your recent funding round raised 9000 dollars and I want to join.' },
    { ...email, opening: profile.headline + ' I want to apply to your company.' },
    { ...email, subject: 'Backend engineering internship' },
    { ...email, subject: 'Great fit\nBcc: someone' },
    { ...email, contribution: 'I have been selected as the backend engineer for your team and am excited to start.' },
    { ...email, contribution: 'Test Candidate and Demo Founder A are in the process of discussing potential contributions.' },
    { ...email, contribution: 'I have extensive backend expertise and would be able to contribute to your product.' },
    { ...email, extra: 'unsupported schema property' },
  ]) {
    const { app, headers, generate } = await setup({ enabled: true, fetcher: async () => completion(output) });
    t.after(() => app.close());
    const strict = await generate('ai');
    assert.equal(strict.statusCode, 422, JSON.stringify(output));
    assert.equal(strict.json().error.code, 'AI_INVALID_OUTPUT');
    assert.deepEqual((await app.inject({ url: '/v1/drafts', headers })).json().drafts, []);
  }
});

test('backend assembles grounded subject/opening from AI-selected source excerpts', async t => {
  const { app, generate } = await setup({ enabled: true, fetcher: async () => completion(email) });
  t.after(() => app.close());
  const response = await generate('ai');
  assert.equal(response.statusCode, 201, response.body);
  const draft = response.json();
  assert.equal(draft.subject, 'Task Queue for Demo Payments');
  assert.ok(draft.body.includes('I was interested in this part of Demo Payments\'s product: "payment workflow tools"'));
  assert.ok(draft.body.includes(email.profileQuote));
  assert.equal(draft.generation.provider, 'groq');
  assert.equal((await app.inject({ method: 'POST', url: '/v1/drafts/browser-ai', payload: {} })).statusCode, 404);
});

test('the project selected by the model is the one quoted in the email', async t => {
  const { app, headers, generate } = await setup({ enabled: true, fetcher: async () => completion({
    ...email, profileFactId: 'F5', profileQuote: 'Built idempotent webhook handlers and replay tools.',
  }) });
  t.after(() => app.close());
  await app.inject({ method: 'PUT', url: '/v1/profile', headers, payload: { ...profile, projects: [
    ...profile.projects,
    { name: 'Webhook Replay', summary: 'Built idempotent webhook handlers and replay tools.', skills: ['Node.js'] },
  ] } });
  const result = await generate('ai');
  assert.equal(result.statusCode, 201, result.body);
  assert.ok(result.json().body.includes('One project I could discuss is Webhook Replay:'));
  assert.ok(!result.json().body.includes('One project I could discuss is Task Queue:'));
});

test('Groq drafts need complete personalisation and reject generic contribution text', async t => {
  let generic = false;
  const { app, headers } = await setup({ enabled: true, fetcher: async () => completion({
    ...email,
    ...(generic ? { contribution: 'I would be interested in exploring how my skills could help your company with backend development.' } : {}),
  }) });
  t.after(() => app.close());
  const payload = { startupId: 'demo-payments', founderId: 'demo-founder-payments', generationMode: 'ai', externalAiConsent: true };
  assert.equal((await app.inject({ method: 'POST', url: '/v1/drafts', headers, payload: { ...payload, externalAiConsent: false } })).json().error.code, 'AI_CONSENT_REQUIRED');
  const good = await app.inject({ method: 'POST', url: '/v1/drafts', headers, payload });
  assert.equal(good.statusCode, 201, good.body);
  assert.equal(good.json().generation.provider, 'groq');
  generic = true;
  const bad = await app.inject({ method: 'POST', url: '/v1/drafts', headers, payload });
  assert.equal(bad.statusCode, 422, bad.body);
  assert.equal((await app.inject({ url: '/v1/drafts', headers })).json().drafts.length, 1);
});

test('malformed JSON, truncated completion, and oversized responses fall back visibly', async t => {
  const invalid = [
    () => json({ choices: [{ finish_reason: 'stop', message: { content: 'not JSON' } }] }),
    () => completion(email, 'length'),
    () => new Response('x'.repeat(25_000)),
  ];
  for (const response of invalid) {
    const { app, generate } = await setup({ enabled: true, fetcher: async () => response() });
    t.after(() => app.close());
    const fallback = (await generate()).json();
    assert.equal(fallback.generator, 'template');
    assert.equal(fallback.generation.fallbackReason, 'invalid_output');
  }
});

test('timeout aborts generation and exposes strict errors or labelled fallback', async t => {
  const { app, generate } = await setup({ enabled: true, timeoutMs: 5, fetcher: async (_url, init) =>
    new Promise((_resolve, reject) => init.signal!.addEventListener('abort', () => reject(new Error('aborted')), { once: true })) });
  t.after(() => app.close());
  assert.equal((await generate('ai')).statusCode, 504);
  const fallback = (await generate()).json();
  assert.equal(fallback.generator, 'template');
  assert.equal(fallback.generation.fallbackReason, 'timeout');
});

test('concurrent AI requests are bounded and deletion during generation prevents saving', async t => {
  let started!: () => void;
  let release!: (response: Response) => void;
  const pending = new Promise<void>(resolve => { started = resolve; });
  const { app, headers, generate } = await setup({ enabled: true, fetcher: async () => {
    started();
    return new Promise(resolve => { release = resolve; });
  } });
  t.after(() => app.close());
  const first = generate('ai').then(response => response);
  await pending;
  assert.equal((await generate('ai')).statusCode, 503);
  assert.equal((await generate()).json().generation.fallbackReason, 'busy');
  assert.equal((await app.inject({ method: 'DELETE', url: '/v1/session', headers })).statusCode, 204);
  release(completion());
  assert.equal((await first).statusCode, 401);
});

test('readiness checks model identity and disabled service stays offline', async t => {
  const service = new AiDraftService({ enabled: true, fetcher: async () => json({ data: [{ id: GROQ_MODEL }] }) });
  assert.equal((await service.status()).available, true);
  assert.equal((await new AiDraftService({ enabled: true, fetcher: async () => json({ data: [{ id: 'another-model' }] }) }).status()).reason, 'model_not_found');
  const { app, generate } = await setup({ enabled: false, fetcher: async () => { throw new Error('No network'); } });
  t.after(() => app.close());
  assert.equal((await app.inject({ url: '/v1/ai/status' })).json().reason, 'disabled');
  assert.equal((await generate('ai')).statusCode, 503);
  assert.equal((await generate()).json().generation.fallbackReason, 'disabled');
  assert.throws(() => new AiDraftService({ timeoutMs: 0 }), /AI_TIMEOUT_MS/);
});
