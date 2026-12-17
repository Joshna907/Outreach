import assert from 'node:assert/strict';
import { test } from 'node:test';
import { contributionFor } from '../src/contribution.js';
import { researchedStartups } from '../src/catalog.js';
import { AiDraftService } from '../src/ai.js';
import { ApiError } from '../src/errors.js';
import type { Profile } from '../src/schemas.js';

const profile: Profile = { name: 'Sample', headline: 'I design posters in Figma.', skills: ['Figma'], interests: [], targetRoles: ['Designer'], preferredLocations: [], updatedAt: new Date().toISOString(), projects: [{ name: 'Posters', summary: 'Designed event posters for a student club in Figma.', skills: [] }] };
const company = researchedStartups.find(s => s.id === 'signoz')!;

test('weak-fit project is rejected before inference in strict and automatic mode', async () => {
  let calls = 0;
  const ai = new AiDraftService({ enabled: true, fetcher: async () => { calls++; throw new Error('Must not spend quota'); } });
  for (const mode of ['ai', 'auto'] as const) await assert.rejects(ai.draft(profile, company, company.founders[0]!, mode), error => error instanceof ApiError && error.code === 'AI_INSUFFICIENT_EVIDENCE');
  assert.equal(calls, 0);
  assert.equal((await ai.draft(profile, company, company.founders[0]!, 'template')).generator, 'template');
});

test('selecting an unrelated project cannot borrow relevance from another project or profile skills', () => {
  const changed = { ...profile, skills: ['Go'], projects: [...profile.projects, { name: 'Trace Lab', summary: 'Instrumented a Go service with OpenTelemetry traces.', skills: [] }] };
  assert.equal(contributionFor(changed, company, 0), null);
  assert.match(contributionFor(changed, company, 1)!, /successful request.*slow or failed request/);
});

test('performance and platform mentions are not misread as form-building evidence', () => {
  const appsmith = researchedStartups.find(s => s.id === 'appsmith')!;
  const unrelated = { ...profile, projects: [{ name: 'Platform Report', summary: 'Wrote a platform performance report using spreadsheets.', skills: [] }] };
  assert.equal(contributionFor(unrelated, appsmith, 0), null);
});

test('nontechnical and no-project backgrounds get concrete proposals without fabricated builds', () => {
  const rocketlane = researchedStartups.find(s => s.id === 'rocketlane')!;
  const chatwoot = researchedStartups.find(s => s.id === 'chatwoot')!;
  assert.match(contributionFor({ ...profile, projects: [{ name: 'Tracker', summary: 'Built a spreadsheet onboarding tracker for volunteers.', skills: [] }] }, rocketlane, 0)!, /task-and-owner checklist/);
  const support = { ...profile, headline: 'I work in customer support and am learning shared inbox tools.', skills: ['Customer Support'], projects: [] };
  assert.match(contributionFor(support, chatwoot)!, /fictional support conversation/);
  const draft = new AiDraftService().fromContribution(support, chatwoot, chatwoot.founders[0]!, { profileFactId: 'F1', profileQuote: support.headline, companyQuote: 'customer conversations', action: 'test' });
  assert.equal(draft.body.split('customer conversations').length - 1, 1);
  assert.ok(!draft.body.includes('similar approach'));
  assert.ok(!draft.body.includes('One project'));
  assert.ok(!draft.body.includes('Sample. \n'));
});
