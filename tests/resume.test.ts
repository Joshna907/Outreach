import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildApp } from '../src/app.js';
import { demoStartups } from '../src/fixtures.js';
import { MAX_RESUME_BYTES, suggestProfile } from '../src/resume.js';
import { multipartBody, pdfFixture } from './pdf-fixture.js';

const resume = pdfFixture([
  'Demo Candidate', 'Backend developer interested in infrastructure.',
  'Skills: TypeScript, Node.js, PostgreSQL, Docker, Go',
  'Project: Built a task queue using Node.js and PostgreSQL.',
]);
type App = Awaited<ReturnType<typeof buildApp>>;
async function setup() {
  const app = await buildApp({ startups: demoStartups, databasePath: ':memory:' });
  const response = await app.inject({ method: 'POST', url: '/v1/sessions' });
  return { app, headers: { authorization: `Bearer ${response.json().token}` } };
}
function upload(app: App, headers: Record<string, string>, data: Buffer = resume, field = 'file') {
  const body = multipartBody([{ data, field }]);
  return app.inject({ method: 'POST', url: '/v1/resume/extract',
    headers: { ...headers, 'content-type': body.contentType }, payload: body.payload });
}

test('real PDF extraction returns reviewable text and grounded suggestions without saving', async t => {
  const { app, headers } = await setup();
  t.after(() => app.close());
  const response = await upload(app, headers);
  assert.equal(response.statusCode, 200, response.body);
  const result = response.json();
  assert.equal(result.pages, 1);
  assert.match(result.text, /Built a task queue/);
  assert.equal(result.suggestedProfile.name, 'Demo Candidate');
  assert.ok(result.suggestedProfile.skills.includes('Node.js'));
  assert.ok(result.suggestedProfile.skills.includes('Go'));
  assert.equal(result.suggestedProfile.headline, null);
  assert.deepEqual(result.suggestedProfile.targetRoles, []);
  assert.deepEqual(result.suggestedProfile.projects, []);
  assert.equal(result.requiresReview, true);
  assert.equal(result.profileSaved, false);
  assert.equal((await app.inject({ url: '/v1/profile', headers })).statusCode, 409);
  assert.ok(result.fieldEvidence.every((evidence: { excerpt: string }) => result.text.includes(evidence.excerpt)));

  // A user confirms/completes the suggestion through the existing profile route.
  const confirmed = {
    ...result.suggestedProfile, headline: 'Backend developer interested in infrastructure.',
    interests: ['payments'], targetRoles: ['Backend Engineer'],
  };
  assert.equal((await app.inject({ method: 'PUT', url: '/v1/profile', headers, payload: confirmed })).statusCode, 200);
  const saved = (await app.inject({ url: '/v1/profile', headers })).json();
  const second = await upload(app, headers, pdfFixture(['Other Candidate', 'Skills: Python and React', 'Built a simple web application.']));
  assert.equal(second.statusCode, 200);
  assert.deepEqual((await app.inject({ url: '/v1/profile', headers })).json(), saved);
  const matches = (await app.inject({ url: '/v1/matches', headers })).json();
  assert.equal(matches.matches[0].startup.id, 'demo-payments');
});

test('PDF upload requires authentication and multipart input', async t => {
  const { app, headers } = await setup();
  t.after(() => app.close());
  assert.equal((await upload(app, {})).statusCode, 401);
  const response = await app.inject({ method: 'POST', url: '/v1/resume/extract', headers, payload: {} });
  assert.equal(response.statusCode, 415);
  assert.equal((await upload(app, headers, resume, 'wrong')).statusCode, 400);
  const empty = multipartBody([]);
  assert.equal((await app.inject({ method: 'POST', url: '/v1/resume/extract',
    headers: { ...headers, 'content-type': empty.contentType }, payload: empty.payload })).statusCode, 400);
});

test('rejects non-PDF, renamed text, corrupt PDF, and multi-file upload', async t => {
  const { app, headers } = await setup();
  t.after(() => app.close());
  for (const part of [
    { data: Buffer.from('not a pdf') },
    { data: resume, filename: 'resume.txt', mime: 'text/plain' },
  ]) {
    const body = multipartBody([part]);
    assert.equal((await app.inject({ method: 'POST', url: '/v1/resume/extract',
      headers: { ...headers, 'content-type': body.contentType }, payload: body.payload })).statusCode, 415);
  }
  const corrupt = await upload(app, headers, Buffer.from('%PDF-1.7\nthis is broken'));
  assert.equal(corrupt.statusCode, 422);
  assert.equal(corrupt.json().error.code, 'PDF_INVALID');
  const two = multipartBody([{ data: resume }, { data: resume }]);
  assert.equal((await app.inject({ method: 'POST', url: '/v1/resume/extract',
    headers: { ...headers, 'content-type': two.contentType }, payload: two.payload })).statusCode, 400);
});

test('empty PDFs remain unreadable after OCR and long PDFs are rejected', async t => {
  const { app, headers } = await setup();
  t.after(() => app.close());
  const empty = await upload(app, headers, pdfFixture([]));
  assert.equal(empty.statusCode, 422);
  assert.equal(empty.json().error.code, 'PDF_NO_TEXT');
  assert.match(empty.json().error.message, /OCR/);
  const long = await upload(app, headers, pdfFixture(['A valid resume text with enough readable content.'], 11));
  assert.equal(long.statusCode, 422);
  assert.equal(long.json().error.code, 'PDF_PAGE_LIMIT');
});

test('upload byte limit and extracted text limit are enforced', async t => {
  const { app, headers } = await setup();
  t.after(() => app.close());
  const oversized = await upload(app, headers, Buffer.concat([resume, Buffer.alloc(MAX_RESUME_BYTES)]));
  assert.equal(oversized.statusCode, 413);
  assert.equal(oversized.json().error.code, 'PDF_TOO_LARGE');
  // Keep text within page bounds; PDF.js can omit text drawn far outside the page.
  const excessive = await upload(app, headers, pdfFixture(Array.from({ length: 80 }, () => 'Sample resume text '.repeat(5)), 10, 6));
  assert.equal(excessive.statusCode, 422);
  assert.equal(excessive.json().error.code, 'PDF_TEXT_LIMIT');
});

test('skill extraction respects token boundaries and leaves preferences empty', () => {
  const result = suggestProfile('Skills and experience\nGoogle products\nJavaScript and Postgres; C++\nInterested in building tools.');
  assert.deepEqual(result.suggestedProfile.skills, ['JavaScript', 'C++', 'PostgreSQL']);
  assert.equal(result.suggestedProfile.name, null);
  assert.deepEqual(suggestProfile('Node.js and TypeScript').suggestedProfile.skills, ['TypeScript', 'Node.js']);
  assert.deepEqual(result.suggestedProfile.preferredLocations, []);
  assert.deepEqual(result.suggestedProfile.interests, []);
  assert.equal(suggestProfile('Backend Developer\nNode.js projects').suggestedProfile.name, null);
});

test('OpenAPI shows a binary PDF picker and session requirement', async t => {
  const { app } = await setup();
  t.after(() => app.close());
  const spec = (await app.inject({ url: '/docs/json' })).json();
  const route = spec.paths['/v1/resume/extract'].post;
  assert.equal(route.requestBody.content['multipart/form-data'].schema.properties.file.format, 'binary');
  assert.ok(route.security[0].bearerAuth);
});
