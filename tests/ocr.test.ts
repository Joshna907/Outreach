import assert from 'node:assert/strict';
import { test } from 'node:test';
import { extractPdf, suggestProfile } from '../src/resume.js';
import { scannedPdfFixture } from './scanned-pdf-fixture.js';
import { PDFParse } from 'pdf-parse';
import { buildApp } from '../src/app.js';
import { multipartBody } from './pdf-fixture.js';

test('real image-only résumé is recognised locally and yields reviewable name/skills', async () => {
  const input = scannedPdfFixture(['Demo Candidate', 'Backend Developer', 'Skills: TypeScript, Node.js, PostgreSQL', 'Built a task queue with retries.']);
  const parser = new PDFParse({ data: new Uint8Array(input), isEvalSupported: false });
  try { assert.ok((await parser.getText()).pages.every(page => page.text.replace(/\s/g, '').length < 20), 'Fixture must have no readable text layer'); }
  finally { await parser.destroy(); }
  const result = await extractPdf(input);
  assert.equal(result.method, 'pdf-ocr-and-rules');
  assert.equal(result.ocrPages, 1);
  assert.match(result.text, /Demo Candidate/);
  assert.match(result.text, /task queue/i);
  const suggestion = suggestProfile(result.text);
  assert.equal(suggestion.suggestedProfile.name, 'Demo Candidate');
  assert.ok(suggestion.suggestedProfile.skills.includes('TypeScript'));
  assert.ok(suggestion.suggestedProfile.skills.includes('Node.js'));
  assert.ok(!('ocrImages' in result));
});

test('more than three scanned pages are rejected and the parser slot is released', async () => {
  await assert.rejects(extractPdf(scannedPdfFixture(['Demo Candidate', 'Skills: Python, PostgreSQL'], 4)), /more than three pages/);
  const pending = extractPdf(scannedPdfFixture(['Demo Candidate', 'Skills: Python, PostgreSQL']));
  await assert.rejects(extractPdf(Buffer.from('invalid')), /Another résumé is being read/);
  assert.equal((await pending).method, 'pdf-ocr-and-rules');
});

test('mixed PDF retains text pages and OCR pages; API requires review and does not save or expose image buffers', async t => {
  const app = await buildApp({ databasePath: ':memory:' });
  t.after(() => app.close());
  const token = (await app.inject({ method: 'POST', url: '/v1/sessions', payload: {} })).json().token;
  const headers = { authorization: `Bearer ${token}` };
  const pdf = scannedPdfFixture(['Demo Candidate', 'Skills: TypeScript, Node.js'], 1, ['Project: Built a PostgreSQL task queue with retries.']);
  const upload = multipartBody([{ data: pdf }]);
  const response = await app.inject({ method: 'POST', url: '/v1/resume/extract', headers: { ...headers, 'content-type': upload.contentType }, payload: upload.payload });
  assert.equal(response.statusCode, 200, response.body);
  const result = response.json();
  assert.equal(result.pages, 2);
  assert.equal(result.ocrPages, 1);
  assert.equal(result.method, 'pdf-ocr-and-rules');
  assert.match(result.text, /Demo Candidate/);
  assert.match(result.text, /PostgreSQL task queue/);
  assert.equal(result.requiresReview, true);
  assert.equal(result.profileSaved, false);
  assert.ok(!('ocrImages' in result) && !('pageTexts' in result) && !('peakWorkerRssMb' in result));
  assert.ok(result.warnings.some((warning: string) => warning.includes('OCR')));
  assert.equal((await app.inject({ url: '/v1/profile', headers })).json().error.code, 'PROFILE_REQUIRED');
});
