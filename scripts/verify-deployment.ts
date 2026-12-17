import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';

// Disposable fictional workspaces only. Never imports .env or sends emails.
const origin = 'https://outreach-or8o.onrender.com';
const report: Record<string, unknown> = { checkedAt: new Date().toISOString(), origin, sendingEnabled: false, checks: [] };
const checks = report.checks as string[];
const sessions: { cookie: string; csrf: string }[] = [];
async function request(path: string, method = 'GET', body?: unknown, session?: typeof sessions[number]) {
  const response = await fetch(origin + path, { method, signal: AbortSignal.timeout(60_000),
    headers: { origin, 'sec-fetch-site': 'same-origin', ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      ...(session ? { cookie: session.cookie, 'x-csrf-token': session.csrf } : {}) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
  const text = await response.text();
  return { status: response.status, data: text ? JSON.parse(text) : null, response };
}
async function workspace() {
  const r = await request('/v1/browser-session', 'POST', {});
  assert.equal(r.status, 201);
  const cookie = r.response.headers.get('set-cookie')!;
  assert.match(cookie, /HttpOnly/i);
  assert.match(cookie, /Secure/i);
  const session = { cookie: cookie.split(';')[0]!, csrf: r.data.csrfToken as string };
  sessions.push(session);
  return session;
}
try {
  const session = await workspace();
  checks.push('Fresh cookie workspace, same-origin POST, Secure/HttpOnly cookie');
  report.health = (await request('/health')).data;
  report.aiStatus = (await request('/v1/ai/status')).data;
  const input = { name: 'Deployment QA', headline: 'I build accessible frontend interfaces with React and TypeScript.', skills: ['React', 'TypeScript'],
    interests: [], targetRoles: ['Frontend Engineer'], preferredLocations: ['Bengaluru'],
    projects: [{ name: 'Accessible Forms', summary: 'Built a React form builder with keyboard navigation and inline validation.', skills: [] }] };
  const profile = await request('/v1/profile', 'PUT', input, session);
  assert.equal(profile.status, 200);
  const matches = await request('/v1/matches', 'GET', undefined, session);
  assert.equal(matches.status, 200);
  const score = matches.data.matches.find((m: {startup: {id: string}}) => m.startup.id === 'appsmith').score;
  await request('/v1/profile', 'PUT', { ...input, targetRoles: [...input.targetRoles, 'Backend Engineer'], preferredLocations: [...input.preferredLocations, 'Chennai'] }, session);
  const alternatives = await request('/v1/matches', 'GET', undefined, session);
  assert.equal(alternatives.data.matches.find((m: {startup: {id: string}}) => m.startup.id === 'appsmith').score, score);
  checks.push('Adding acceptable roles/locations preserves Appsmith score');
  const current = (await request('/v1/profile', 'GET', undefined, session)).data;
  const startup = (await request('/v1/startups/appsmith')).data;
  const payload = { startupId: startup.id, founderId: startup.founders[0].id, projectIndex: 0, profileUpdatedAt: current.updatedAt };
  const template = await request('/v1/drafts', 'POST', { ...payload, generationMode: 'template' }, session);
  assert.equal(template.status, 201);
  assert.ok(template.data.body.includes(input.projects[0]!.summary));
  assert.equal(template.data.generator, 'template');
  checks.push('Explicit untagged project retained in labelled template');
  const draftPath = `/v1/drafts/${template.data.id}`;
  assert.equal((await request(draftPath, 'PATCH', { subject: 'Reviewed deployment QA', status: 'reviewed' }, session)).status, 200);
  const reopened = await request(draftPath, 'GET', undefined, session);
  assert.equal(reopened.data.subject, 'Reviewed deployment QA');
  assert.equal(reopened.data.status, 'reviewed');
  checks.push('Edit, review, save and reopen via independent HTTP request');
  const other = await workspace();
  assert.equal((await request(draftPath, 'GET', undefined, other)).status, 404);
  checks.push('Separate workspace cannot read draft');
  let ai = await request('/v1/drafts', 'POST', { ...payload, generationMode: 'ai', externalAiConsent: true }, session);
  const aiAttempts = [{ status: ai.status, ...(ai.status === 201 ? {} : { error: ai.data }) }];
  for (let attempt = 0; ai.status === 429 && attempt < 2; attempt++) {
    const seconds = Number(ai.data?.error?.retryAfterSeconds);
    if (!Number.isFinite(seconds) || seconds < 1 || seconds > 180) break;
    console.log(`Shared production AI allowance: waiting ${seconds}s`);
    for (let remaining = seconds; remaining > 0; remaining -= 30) {
      await delay(Math.min(remaining, 30) * 1000 + 100);
      if (remaining > 30) console.log(`Production allowance wait: ${remaining - 30}s remaining`);
    }
    ai = await request('/v1/drafts', 'POST', { ...payload, generationMode: 'ai', externalAiConsent: true }, session);
    aiAttempts.push({ status: ai.status, ...(ai.status === 201 ? {} : { error: ai.data }) });
  }
  report.aiAttempts = aiAttempts;
  report.strictAi = { status: ai.status, result: ai.data };
  if (ai.status === 201) {
    assert.equal(ai.data.generator, 'ai');
    assert.equal(ai.data.generation.groundingMode, 'extractive-v2');
    assert.equal(ai.data.generation.fallbackReason, null);
    assert.ok(ai.data.body.includes('form-flow demo'));
    assert.ok(!ai.data.body.includes('whether a similar approach'));
    const aiPath = `/v1/drafts/${ai.data.id}`;
    assert.equal((await request(aiPath, 'PATCH', { subject: 'Reviewed live AI draft', status: 'reviewed' }, session)).status, 200);
    const savedAi = (await request(aiPath, 'GET', undefined, session)).data;
    assert.equal(savedAi.subject, 'Reviewed live AI draft');
    assert.equal(savedAi.status, 'reviewed');
    assert.equal(savedAi.generation.groundingMode, 'extractive-v2');
    assert.equal((await request(aiPath, 'GET', undefined, other)).status, 404);
    checks.push('Real deployed extractive-v2 AI-only generation, concrete suggestion, edit/review/save/reopen and isolation');
  } else { checks.push(`AI-only returns explicit error (${ai.status}); no fake success`); }
  const beforeWeak = (await request('/v1/drafts', 'GET', undefined, session)).data.drafts.length;
  const weak = (await request('/v1/profile', 'PUT', { ...input, projects: [{ name: 'Posters', summary: 'Designed event posters in Figma for a student art club.', skills: [] }] }, session)).data;
  for (const mode of ['ai', 'auto']) {
    const rejected = await request('/v1/drafts', 'POST', { ...payload, profileUpdatedAt: weak.updatedAt, generationMode: mode, externalAiConsent: true }, session);
    assert.equal(rejected.status, 422);
    assert.equal(rejected.data.error.code, 'AI_INSUFFICIENT_EVIDENCE');
  }
  assert.equal((await request('/v1/drafts', 'GET', undefined, session)).data.drafts.length, beforeWeak);
  checks.push('Weak selected project rejected in AI and automatic modes without saving a fallback');
  assert.equal((await request('/v1/send', 'POST', {}, session)).status, 404);
  checks.push('No sending endpoint');
  report.research = (await request('/v1/research')).data;
  assert.equal((report.research as { summary: { mailboxVerified: number } }).summary.mailboxVerified, 0);
  console.log(JSON.stringify({ checks, aiStatus: report.aiStatus, strictAiStatus: ai.status, aiError: ai.status === 201 ? null : ai.data }, null, 2));
  assert.equal(ai.status, 201, 'The live strict AI flow did not succeed; consult the saved report.');
} finally {
  report.cleanup = await Promise.all(sessions.map(async session => ({ status: (await request('/v1/session', 'DELETE', undefined, session)).status })));
  await writeFile(new URL('../submission/deployment-verification.json', import.meta.url), JSON.stringify(report, null, 2) + '\n');
}
