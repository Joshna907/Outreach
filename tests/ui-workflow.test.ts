import assert from 'node:assert/strict';
import { test } from 'node:test';
import { profileFormAfterSave } from '../web/src/profile-save.js';
import { fromProfile, sampleProfile, type Profile } from '../web/src/model.js';
import { errorMessage, RequestError } from '../web/src/api.js';
import { templateFallbackMessage } from '../web/src/ai-presentation.js';

const saved: Profile = { ...sampleProfile, updatedAt: '2026-12-17T00:00:00.000Z' };

test('a slow profile save preserves background and project edits made during the request', () => {
  const submitted = fromProfile(saved);
  const current = { ...submitted, headline: 'A newer factual background', projects: submitted.projects.map(p => ({ ...p, summary: 'A newer project description' })) };
  assert.equal(profileFormAfterSave(current, submitted, saved), current);
  assert.deepEqual(profileFormAfterSave(submitted, submitted, saved), fromProfile(saved));
});

test('insufficient grounding is not presented as an AI outage', () => {
  const message = 'Choose a more relevant project or company, or add a factual example.';
  assert.equal(errorMessage(new RequestError(422, 'AI_INSUFFICIENT_EVIDENCE', message)), message);
});

test('template fallback distinguishes budget limits from connection failures', () => {
  assert.match(templateFallbackMessage('quota_exceeded'), /shared AI usage limit/);
  assert.match(templateFallbackMessage('context_too_large'), /input budget/);
  assert.match(templateFallbackMessage('disabled'), /turned off/);
  assert.match(templateFallbackMessage('unavailable'), /AI was unavailable/);
});
