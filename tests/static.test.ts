import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { buildApp } from '../src/app.js';

test('built UI and API docs coexist without exposing private API data or other files', async () => {
  const folder = mkdtempSync(join(tmpdir(), 'proofr-static-'));
  const publicFolder = join(folder, 'public');
  mkdirSync(publicFolder);
  writeFileSync(join(publicFolder, 'index.html'), '<!doctype html><title>Startup Outreach</title><div id="root"></div>');
  writeFileSync(join(folder, 'private.txt'), 'not a public asset');
  const app = await buildApp({ databasePath: ':memory:', staticDirectory: publicFolder });
  try {
    const home = await app.inject({ url: '/' });
    assert.equal(home.statusCode, 200);
    assert.match(home.headers['content-type'] ?? '', /text\/html/);
    assert.match(home.body, /Startup Outreach/);
    assert.equal((await app.inject({ url: '/docs/' })).statusCode, 200);
    assert.equal((await app.inject({ url: '/v1/profile' })).statusCode, 401);
    assert.equal((await app.inject({ url: '/private.txt' })).statusCode, 404);
    assert.equal((await app.inject({ url: '/data/proofr.sqlite' })).statusCode, 404);
  } finally {
    await app.close();
    rmSync(folder, { recursive: true, force: true });
  }
});
