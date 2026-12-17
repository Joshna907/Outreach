import assert from 'node:assert/strict';
import { test, mock } from 'node:test';
import { groqFetcher } from '../src/groq.js';

test('missing Groq credential stays offline without making a network request', async t => {
  const previous = process.env.GROQ_API_KEY;
  delete process.env.GROQ_API_KEY;
  t.after(() => { if (previous === undefined) delete process.env.GROQ_API_KEY; else process.env.GROQ_API_KEY = previous; });
  const stub = mock.method(globalThis, 'fetch', async () => { throw new Error('Should not call network'); });
  t.after(() => stub.mock.restore());
  const response = await groqFetcher('https://api.groq.com/openai/v1/models', {});
  assert.equal(response.status, 503);
  assert.equal(stub.mock.callCount(), 0);
});

test('Groq credentials go only to the fixed server endpoint, with bounded JSON generation', async t => {
  const previous = process.env.GROQ_API_KEY;
  process.env.GROQ_API_KEY = 'test-only-not-a-real-key';
  t.after(() => { if (previous === undefined) delete process.env.GROQ_API_KEY; else process.env.GROQ_API_KEY = previous; });
  const stub = mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
    assert.equal(url, 'https://api.groq.com/openai/v1/chat/completions');
    assert.equal(new Headers(init.headers).get('authorization'), 'Bearer test-only-not-a-real-key');
    const body = JSON.parse(String(init.body));
    assert.deepEqual(body.response_format, { type: 'json_object' });
    assert.equal(body.max_completion_tokens, 1200);
    assert.equal(body.reasoning_effort, 'low');
    assert.equal(body.max_tokens, undefined);
    assert.ok(!JSON.stringify(body).includes('test-only-not-a-real-key'));
    return Response.json({ choices: [] });
  });
  t.after(() => stub.mock.restore());
  await groqFetcher('https://api.groq.com/openai/v1/chat/completions', { body: JSON.stringify({ messages: [], model: 'openai/gpt-oss-20b', max_tokens: 512 }) });
  await assert.rejects(groqFetcher('https://untrusted.example/v1/chat/completions', {}), /Unsupported inference path/);
});
