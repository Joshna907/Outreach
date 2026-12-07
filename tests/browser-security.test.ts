import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildApp } from '../src/app.js';

const profile = { name: 'Cookie Test', headline: 'I build backend tools.', skills: ['Node.js'], interests: [], targetRoles: [], preferredLocations: [], projects: [] };
const cookieOf = (response: { headers: Record<string, unknown> }) => String(response.headers['set-cookie']).split(';')[0]!;

test('browser credentials remain in HttpOnly cookies and mutation requires the matching CSRF token', async t => {
  const app = await buildApp({ databasePath: ':memory:' });
  t.after(() => app.close());
  const created = await app.inject({ method: 'POST', url: '/v1/browser-session', payload: {} });
  assert.equal(created.statusCode, 201);
  assert.equal(created.json().token, undefined);
  assert.match(String(created.headers['set-cookie']), /HttpOnly/);
  assert.match(String(created.headers['set-cookie']), /SameSite=Strict/);
  const cookie = cookieOf(created);
  const csrf = created.json().csrfToken;
  const write = (headers: Record<string, string>) => app.inject({ method: 'PUT', url: '/v1/profile', headers, payload: profile });
  assert.equal((await write({ cookie })).statusCode, 403);
  assert.equal((await write({ cookie, 'x-csrf-token': '0'.repeat(64) })).statusCode, 403);
  assert.equal((await write({ cookie, 'x-csrf-token': csrf, origin: 'https://untrusted.example' })).statusCode, 403);
  assert.equal((await write({ cookie, 'x-csrf-token': csrf })).statusCode, 200);
  const restored = await app.inject({ url: '/v1/browser-session', headers: { cookie } });
  assert.equal(restored.json().csrfToken, csrf);
  assert.equal(restored.json().token, undefined);
  const other = await app.inject({ method: 'POST', url: '/v1/browser-session', payload: {} });
  assert.equal((await write({ cookie: cookieOf(other), 'x-csrf-token': csrf })).statusCode, 403);
  assert.equal((await app.inject({ method: 'DELETE', url: '/v1/session', headers: { cookie, 'x-csrf-token': csrf } })).statusCode, 204);
  assert.equal((await app.inject({ url: '/v1/profile', headers: { cookie } })).statusCode, 401);
});

test('browser migration preserves a valid old workspace without returning its authentication secret', async t => {
  const app = await buildApp({ databasePath: ':memory:' });
  t.after(() => app.close());
  const token = (await app.inject({ method: 'POST', url: '/v1/sessions', payload: {} })).json().token;
  const headers = { authorization: `Bearer ${token}` };
  await app.inject({ method: 'PUT', url: '/v1/profile', headers, payload: profile });
  const migrated = await app.inject({ method: 'POST', url: '/v1/browser-session', headers, payload: {} });
  assert.equal(migrated.statusCode, 200);
  assert.equal(migrated.json().token, undefined);
  assert.equal((await app.inject({ url: '/v1/profile', headers: { cookie: cookieOf(migrated) } })).json().name, profile.name);
});

test('trusted HTTPS proxy sets host-only Secure cookies, HSTS and executable-script restrictions', async t => {
  const app = await buildApp({ databasePath: ':memory:', trustLocalProxy: true });
  t.after(() => app.close());
  const headers = { host: 'preview.example', 'x-forwarded-proto': 'https', 'x-forwarded-for': '198.51.100.8', origin: 'https://preview.example' };
  const created = await app.inject({ method: 'POST', url: '/v1/browser-session', remoteAddress: '127.0.0.1', headers, payload: {} });
  assert.equal(created.statusCode, 201, created.body);
  assert.match(String(created.headers['set-cookie']), /^__Host-outreach_session=/);
  assert.match(String(created.headers['set-cookie']), /; Secure/);
  assert.doesNotMatch(String(created.headers['set-cookie']), /Domain=/i);
  assert.match(String(created.headers['strict-transport-security']), /max-age=/);
  assert.match(String(created.headers['content-security-policy']), /script-src 'self';/);
  assert.doesNotMatch(String(created.headers['content-security-policy']), /script-src[^;]*'unsafe-/);
  assert.match(String(created.headers['permissions-policy']), /camera=\(\)/);
  const evil = await app.inject({ method: 'POST', url: '/v1/browser-session', headers: { origin: 'https://untrusted.example' }, payload: {} });
  assert.equal(evil.statusCode, 403);
});

test('trusted proxy visitors receive independent buckets, but forged headers from untrusted peers do not', async () => {
  for (const trusted of [true, false]) {
    const app = await buildApp({ databasePath: ':memory:', trustLocalProxy: true });
    try {
      const statuses = [];
      for (let i = 1; i <= 11; i++) statuses.push((await app.inject({ method: 'POST', url: '/v1/sessions', payload: {},
        remoteAddress: trusted ? '127.0.0.1' : '192.0.2.77', headers: { 'x-forwarded-for': `198.51.100.${i}` },
      })).statusCode);
      assert.equal(statuses.at(-1), trusted ? 201 : 429);
    } finally { await app.close(); }
  }
});

test('IPv6 addresses within one /64 share their anonymous request allowance', async t => {
  const app = await buildApp({ databasePath: ':memory:' });
  t.after(() => app.close());
  const statuses = [];
  for (let i = 1; i <= 11; i++) statuses.push((await app.inject({ method: 'POST', url: '/v1/sessions', payload: {}, remoteAddress: `2001:db8:1234:5678::${i.toString(16)}` })).statusCode);
  assert.equal(statuses[9], 201);
  assert.equal(statuses[10], 429);
});

test('valid workspaces cannot bypass draft request limits by rotating IP addresses', async t => {
  const app = await buildApp({ databasePath: ':memory:' });
  t.after(() => app.close());
  const token = (await app.inject({ method: 'POST', url: '/v1/sessions', payload: {} })).json().token;
  const headers = { authorization: `Bearer ${token}` };
  await app.inject({ method: 'PUT', url: '/v1/profile', headers, payload: profile });
  const statuses = [];
  for (let i = 1; i <= 11; i++) statuses.push((await app.inject({ method: 'POST', url: '/v1/drafts', headers, remoteAddress: `198.51.100.${i}`,
    payload: { startupId: 'razorpay', founderId: 'shashank-kumar', generationMode: 'template' },
  })).statusCode);
  assert.equal(statuses[9], 201);
  assert.equal(statuses[10], 429);
});
