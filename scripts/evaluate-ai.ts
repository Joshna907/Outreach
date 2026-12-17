import { loadEnvFile } from 'node:process';
import { existsSync } from 'node:fs';
import { writeFile } from 'node:fs/promises';
import { AiDraftService } from '../src/ai.js';
import { researchedStartups } from '../src/catalog.js';
import type { Profile } from '../src/schemas.js';
import { openStore, databaseOptionsFromEnv } from '../src/storage.js';
import { createBudgetedGroqFetcher, budgetFromEnv } from '../src/groq.js';

if (existsSync('.env')) loadEnvFile('.env');
const ledger = await openStore(databaseOptionsFromEnv(process.env));
const service = new AiDraftService({ enabled: true, timeoutMs: 120_000, fetcher: createBudgetedGroqFetcher(ledger, budgetFromEnv(process.env)) });
const cases = [
  { company: 'Razorpay', skills: ['Node.js', 'PostgreSQL'], project: 'Webhook Replay', work: 'Built a local webhook receiver with idempotent handlers and a replay queue.', terms: ['webhook', 'idempoten', 'replay'] },
  { company: 'Razorpay', skills: ['Node.js'], project: 'SDK Playground', work: 'Built a typed API client and an interactive playground to inspect request failures.', terms: ['client', 'playground', 'request', 'API'] },
  { company: 'Zepto', skills: ['Python', 'PostgreSQL'], project: 'Inventory Simulator', work: 'Built a personal inventory simulator with stock reservations and concurrent order handling.', terms: ['inventory', 'stock', 'order', 'reservation'] },
  { company: 'Juspay', skills: ['TypeScript'], project: 'Checkout Sandbox', work: 'Built a checkout sandbox with retry states and accessible form validation.', terms: ['checkout', 'retry', 'validation', 'accessible'] },
  { company: 'FamApp', skills: ['Python'], project: 'Budget Notebook', work: 'Built a personal spending categoriser and a budget dashboard using sample transactions.', terms: ['spending', 'budget', 'categor', 'transaction'] },
];
const results = [];
try {
  if (!(await service.status()).available) throw new Error('Inference is unavailable. Configure GROQ_API_KEY for the Free plan, and check the Free-plan quota.');
  for (const [index, item] of cases.entries()) {
    const startup = researchedStartups.find(startup => startup.name === item.company)!;
    const profile: Profile = { name: `Sample Candidate ${index + 1}`, headline: 'I build personal software projects and am looking for a backend engineering internship.',
      skills: item.skills, interests: [], targetRoles: ['Backend Engineer'], preferredLocations: [], updatedAt: new Date().toISOString(),
      projects: [{ name: item.project, summary: item.work, skills: item.skills }] };
    console.log(`Evaluating ${item.company}: ${item.project}`);
    const start = Date.now();
    try {
      const draft = await service.draft(profile, startup, startup.founders[0]!, 'ai');
      const angle = draft.body.split('\n\n').find(paragraph => paragraph.startsWith('I would be interested')) ?? '';
      results.push({ company: item.company, project: item.project, accepted: true, elapsedMs: Date.now() - start,
        projectQuoted: draft.selectedProject?.name === item.project && draft.evidence.some(fact => fact.text.includes(item.work)), specificConnectionSignal: item.terms.some(term => draft.body.toLowerCase().includes(term.toLowerCase())),
        subject: draft.subject, body: draft.body, evidence: draft.evidence });
    } catch (error) {
      results.push({ company: item.company, project: item.project, accepted: false, elapsedMs: Date.now() - start, error: error instanceof Error ? error.message : String(error) });
    }
  }
  const report = { checkedAt: new Date().toISOString(), model: service.model, sendingEnabled: false,
    note: 'Extractive protocol: model selects verbatim evidence spans and a future-experiment action; server assembles historical statements. Lexical signals are screening aids, not a human quality score. Inspect every output. Earlier free-text evaluations do not validate this protocol.', results };
  await writeFile(new URL('../submission/backend-ai-evaluation.json', import.meta.url), JSON.stringify(report, null, 2) + '\n');
  console.log(JSON.stringify(report, null, 2));
  if (results.some(result => !result.accepted || !('projectQuoted' in result && result.projectQuoted))) process.exitCode = 1;
} finally { service.close(); await ledger.close(); }
