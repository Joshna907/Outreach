import assert from 'node:assert/strict';
import { buildApp } from '../src/app.js';
import { demoStartups } from '../src/fixtures.js';

// Real local inference on fictional inputs. Does not contact any founder or save a DB file.
const app = await buildApp({ startups: demoStartups, databasePath: ':memory:', ai: {
  enabled: true, baseUrl: process.env.AI_BASE_URL, model: process.env.AI_MODEL,
  fetcher: process.env.AI_SMOKE_DEBUG === 'true' ? async (url, init) => {
    const response = await fetch(url, init);
    if (url.endsWith('/v1/chat/completions')) {
      console.log('Synthetic smoke-test model response:', await response.clone().text());
    }
    return response;
  } : undefined,
} });
try {
  const readiness = (await app.inject({ url: '/v1/ai/status' })).json();
  assert.equal(readiness.available, true, 'Start the model with npm.cmd run ai:serve first.');
  const session = (await app.inject({ method: 'POST', url: '/v1/sessions' })).json();
  const headers = { authorization: `Bearer ${session.token}` };
  const saved = await app.inject({ method: 'PUT', url: '/v1/profile', headers, payload: {
    name: 'Demo Candidate', headline: 'I build backend tools with TypeScript and Node.js.',
    skills: ['TypeScript', 'Node.js', 'PostgreSQL'], interests: ['payments'],
    targetRoles: ['Backend Engineer'], preferredLocations: ['Bengaluru'],
    projects: [{ name: 'Task Queue', summary: 'Built a task queue for a personal workflow automation project.', skills: ['Node.js'] }],
  } });
  assert.equal(saved.statusCode, 200);
  const response = await app.inject({ method: 'POST', url: '/v1/drafts', headers, payload: {
    startupId: 'demo-payments', founderId: 'demo-founder-payments', generationMode: 'ai',
  } });
  assert.equal(response.statusCode, 201, response.body);
  const draft = response.json();
  assert.equal(draft.generator, 'local-ai');
  assert.equal(draft.generation.fallbackReason, null);
  console.log(JSON.stringify({ generator: draft.generator, generation: draft.generation,
    subject: draft.subject, body: draft.body, evidence: draft.evidence, warnings: draft.warnings }, null, 2));
} finally { await app.close(); }
