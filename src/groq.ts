export const GROQ_API_BASE = 'https://api.groq.com/openai';
export const GROQ_MODEL = 'openai/gpt-oss-20b';
import type { BudgetLedger, BudgetLimits } from './ai-budget.js';
import { setTimeout as delay } from 'node:timers/promises';

export const DEFAULT_GROQ_BUDGET: BudgetLimits = { rpm: 8, rpd: 80, tpm: 6000, tpd: 150000 };
export function budgetFromEnv(env: NodeJS.ProcessEnv): BudgetLimits {
  return Object.fromEntries(Object.entries(DEFAULT_GROQ_BUDGET).map(([key, ceiling]) => {
    const value = Number(env[`GROQ_BUDGET_${key.toUpperCase()}`] ?? ceiling);
    if (!Number.isSafeInteger(value) || value < 1 || value > ceiling) throw new Error(`GROQ_BUDGET_${key.toUpperCase()} must be between 1 and ${ceiling}.`);
    return [key, value];
  })) as BudgetLimits;
}
const quotaResponse = (seconds: number) => Response.json({ error: 'Shared AI allowance reached. Use template mode or retry after the indicated wait.' }, { status: 429, headers: { 'retry-after': String(seconds) } });
export function providerRetryMs(value: string | null) {
  if (!value) return 60_000;
  const seconds = Number(value);
  const ms = Number.isFinite(seconds) ? seconds * 1000 : Date.parse(value) - Date.now();
  return Number.isFinite(ms) ? Math.min(86_400_000, Math.max(1000, ms)) : 60_000;
}

export function createBudgetedGroqFetcher(ledger: BudgetLedger, limits = DEFAULT_GROQ_BUDGET, transport = groqFetcher) {
  return async (url: string, init: RequestInit): Promise<Response> => {
    if (url !== `${GROQ_API_BASE}/v1/chat/completions`) return transport(url, init);
    // UTF-8 bytes plus message framing and maximum output: deliberately conservative,
    // not a tokenizer or a claim about exact provider billing. Never refund uncertain attempts.
    const input = JSON.parse(String(init.body));
    const reservedTokens = Buffer.byteLength(JSON.stringify(input.messages ?? [])) + 256 + 1200;
    if (reservedTokens > limits.tpm || reservedTokens > limits.tpd) return Response.json({ error: 'Selected AI context is too large for the shared token budget. Shorten your profile/project text or use template mode.' }, { status: 413 });
    for (let attempt = 0; attempt < 2; attempt++) {
      init.signal?.throwIfAborted();
      const decision = await ledger.reserveAiBudget(reservedTokens, limits);
      if (!decision.allowed) return quotaResponse(decision.retryAfterSeconds);
      const response = await transport(url, init);
      if (response.status === 429) {
        const wait = providerRetryMs(response.headers.get('retry-after'));
        await ledger.pauseAiBudget(Date.now() + wait);
        await response.body?.cancel();
        // Long provider waits return immediately; never tie up a request for a minute/day.
        if (attempt === 0 && wait <= 1000) { await delay(wait, undefined, { signal: init.signal ?? undefined }); continue; }
        return quotaResponse(Math.ceil(wait / 1000));
      }
      if (attempt === 0 && [500, 502, 503, 504].includes(response.status)) {
        const wait = response.headers.has('retry-after') ? providerRetryMs(response.headers.get('retry-after')) : 500;
        if (wait > 1000) { await ledger.pauseAiBudget(Date.now() + wait); return response; }
        await response.body?.cancel();
        await delay(wait, undefined, { signal: init.signal ?? undefined });
        continue;
      }
      return response;
    }
    return quotaResponse(60);
  };
}

// Credentials stay in the server environment. No SDK or browser token is needed.
export async function groqFetcher(url: string, init: RequestInit): Promise<Response> {
  const key = process.env.GROQ_API_KEY?.trim();
  if (!key) return Response.json({ error: 'GROQ_API_KEY is not configured on the server.' }, { status: 503 });
  if (![`${GROQ_API_BASE}/v1/models`, `${GROQ_API_BASE}/v1/chat/completions`].includes(url)) throw new Error('Unsupported inference path');
  const isModels = url === `${GROQ_API_BASE}/v1/models`;
  const headers = { authorization: `Bearer ${key}`, 'content-type': 'application/json' };
  if (isModels) return fetch('https://api.groq.com/openai/v1/models', { method: 'GET', headers, signal: init.signal, redirect: 'error' });
  const body = JSON.parse(String(init.body));
  // JSON mode is paired with application validation; never assume semantic truth.
  body.response_format = { type: 'json_object' };
  body.reasoning_effort = 'low';
  body.max_completion_tokens = 1200;
  delete body.max_tokens;
  delete body.seed;
  return fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST', headers, body: JSON.stringify(body), signal: init.signal, redirect: 'error',
  });
}
