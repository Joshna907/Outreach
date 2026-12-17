import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { multipartBody, pdfFixture } from '../tests/pdf-fixture.js';
import { scannedPdfFixture } from '../tests/scanned-pdf-fixture.js';
const scanned = process.argv.includes('--ocr');
const origin = 'https://outreach-or8o.onrender.com';
const base = { origin, 'sec-fetch-site': 'same-origin' };
const created = await fetch(origin + '/v1/browser-session', { method: 'POST', headers: { ...base, 'content-type': 'application/json' }, body: '{}', signal: AbortSignal.timeout(45000) });
assert.equal(created.status, 201);
const details = await created.json() as { csrfToken: string };
const headers = { ...base, cookie: created.headers.get('set-cookie')!.split(';')[0]!, 'x-csrf-token': details.csrfToken };
const report: Record<string, unknown> = { checkedAt: new Date().toISOString(), input: scanned ? 'Generated image-only fictional résumé; no text layer or personal data.' : 'Generated one-page fictional PDF; no personal data.' };
try {
  const lines = ['Demo Candidate', 'Backend developer.', 'Skills: TypeScript, Node.js, PostgreSQL', 'Built a task queue using Node.js.'];
  const pdf = scanned ? scannedPdfFixture(lines) : pdfFixture(lines);
  const upload = multipartBody([{ data: pdf }]);
  const response = await fetch(origin + '/v1/resume/extract', { method: 'POST', headers: { ...headers, 'content-type': upload.contentType }, body: new Uint8Array(upload.payload).buffer, signal: AbortSignal.timeout(60000) });
  const result = await response.json() as { pages: number; method?: string; ocrPages?: number; profileSaved: boolean; requiresReview: boolean; suggestedProfile: { name: string; skills: string[] } };
  report.extraction = { status: response.status, ...result };
  assert.equal(response.status, 200);
  assert.equal(result.pages, 1);
  assert.equal(result.suggestedProfile.name, 'Demo Candidate');
  assert.ok(result.suggestedProfile.skills.includes('Node.js'));
  assert.equal(result.requiresReview, true);
  assert.equal(result.profileSaved, false);
  if (scanned) { assert.equal(result.method, 'pdf-ocr-and-rules'); assert.equal(result.ocrPages, 1); }
  const profile = await fetch(origin + '/v1/profile', { headers, signal: AbortSignal.timeout(30000) });
  assert.equal(profile.status, 409);
  report.noAutomaticProfileSave = true;
  const bad = multipartBody([{ data: Buffer.from('Not a PDF'), filename: 'resume.pdf' }]);
  const rejected = await fetch(origin + '/v1/resume/extract', { method: 'POST', headers: { ...headers, 'content-type': bad.contentType }, body: new Uint8Array(bad.payload).buffer, signal: AbortSignal.timeout(30000) });
  assert.equal(rejected.status, 415);
  report.invalidFileRejected = true;
} finally {
  const cleanup = await fetch(origin + '/v1/session', { method: 'DELETE', headers, signal: AbortSignal.timeout(30000) });
  report.cleanupStatus = cleanup.status;
  await writeFile(scanned ? 'submission/live-ocr-verification.json' : 'submission/live-pdf-verification.json', JSON.stringify(report, null, 2) + '\n');
}
console.log('Live PDF extraction, reviewed suggestions, no auto-save, invalid-file rejection and cleanup passed.');
