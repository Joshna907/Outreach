import assert from 'node:assert/strict';
import { test } from 'node:test';
import { aiPresentation } from '../web/src/ai-presentation.js';

test('initial and in-flight checks never claim the service is offline', () => {
  assert.equal(aiPresentation(null, true).label, 'Checking AI…');
  assert.equal(aiPresentation({ available: false, reason: 'unavailable', model: 'example' }, true).label, 'Checking AI…');
  assert.equal(aiPresentation(null, false).label, 'AI status unknown');
});

test('successful connection, disabled, quota and missing model states remain distinct', () => {
  const status = { available: false, model: 'example' };
  assert.equal(aiPresentation({ ...status, available: true, reason: null }, false).label, 'AI connected');
  assert.equal(aiPresentation({ ...status, reason: 'disabled' }, false).label, 'AI turned off');
  assert.equal(aiPresentation({ ...status, reason: 'quota_exceeded' }, false).label, 'AI limit reached');
  assert.equal(aiPresentation({ ...status, reason: 'model_not_found' }, false).label, 'AI model unavailable');
  assert.equal(aiPresentation({ ...status, reason: 'unavailable' }, false).label, 'AI unavailable');
});
