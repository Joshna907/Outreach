import { loadEnvFile } from 'node:process';
import { existsSync } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import { AiDraftService } from '../src/ai.js';
import { researchedStartups } from '../src/catalog.js';
import type { Profile } from '../src/schemas.js';
import { openStore, databaseOptionsFromEnv } from '../src/storage.js';
import { createBudgetedGroqFetcher, budgetFromEnv } from '../src/groq.js';
import { ApiError } from '../src/errors.js';
import { setTimeout as delay } from 'node:timers/promises';

if (existsSync('.env')) loadEnvFile('.env');
const ledger = await openStore(databaseOptionsFromEnv(process.env));
const budgeted = createBudgetedGroqFetcher(ledger, budgetFromEnv(process.env));
let modelOutputs: unknown[] = [];
const service = new AiDraftService({ enabled: true, timeoutMs: 120_000, fetcher: async (url, init) => {
  const response = await budgeted(url, init);
  if (url.endsWith('/chat/completions') && response.ok) modelOutputs.push(await response.clone().json());
  return response;
} });
const diverseCases = [
  { company: 'Appsmith', skills: ['React', 'TypeScript'], project: 'Accessible Forms', work: 'Built a React form builder with keyboard navigation and inline validation.', headline: 'I build accessible frontend tools with React and TypeScript.', role: 'Frontend Engineer' },
  { company: 'SigNoz', skills: ['Go', 'OpenTelemetry'], project: 'Trace Lab', work: 'Built a Go service instrumented with OpenTelemetry spans and a latency dashboard.', headline: 'I build small Go services and experiment with observability.', role: 'Backend Engineer' },
  { company: 'Sarvam AI', skills: ['Python'], project: 'Speech Evaluation', work: 'Built a Python notebook comparing transcription errors on a small public Hindi audio dataset.', headline: 'I study machine learning and evaluate speech tools in Python.', role: 'ML Engineer' },
  { company: 'Rocketlane', skills: ['Spreadsheets'], project: 'Onboarding Tracker', work: 'Built a spreadsheet tracker for volunteer onboarding tasks, owners and completion dates.', headline: 'I coordinate volunteer onboarding and organise work in spreadsheets.', role: 'Operations' },
  { company: 'Chatwoot', skills: ['Customer Support'], headline: 'I work in customer support and am learning how shared inbox tools organise conversations.', role: 'Customer Support' },
  { company: 'SigNoz', skills: ['Figma'], project: 'Poster Study', work: 'Designed a collection of event posters in Figma for a student art club.', headline: 'I am a student designer focused on typography and event posters.', role: 'Designer' },
];
const retryFailed = process.argv.includes('--retry-failed');
const results: Record<string, unknown>[] = retryFailed
  ? JSON.parse(await readFile(new URL('../submission/backend-ai-evaluation.json', import.meta.url), 'utf8')).results : [];
const report = () => ({ checkedAt: new Date().toISOString(), model: service.model, sendingEnabled: false,
  note: 'Extractive-v2. Five positive fictional backgrounds and one expected insufficient-evidence rejection before inference. Strict AI only. Shared persistent quota ledger retained. Exact quotes establish provenance, not semantic relevance. Server supplies bounded future-work suggestions. Inspect every output.', results });
const save = () => writeFile(new URL('../submission/backend-ai-evaluation.json', import.meta.url), JSON.stringify(report(), null, 2) + '\n');
try {
  if (!(await service.status()).available) throw new Error('Inference is unavailable. Configure GROQ_API_KEY for the Free plan, and check the Free-plan quota.');
  for (const [index, item] of diverseCases.entries()) {
    if (retryFailed && results[index]?.accepted) continue;
    const startup = researchedStartups.find(startup => startup.name === item.company)!;
    const profile: Profile = { name: `Sample Candidate ${index + 1}`, headline: item.headline,
      skills: item.skills, interests: [], targetRoles: [item.role], preferredLocations: [], updatedAt: new Date().toISOString(),
      projects: item.project ? [{ name: item.project, summary: item.work!, skills: [] }] : [] };
    console.log(`Evaluating ${item.company}: ${item.project ?? 'no project'}`);
    const start = Date.now();
    modelOutputs = [];
    const previous = results[index];
    try {
      let draft;
      for (let attempt = 0; ; attempt++) {
        try { draft = await service.draft(profile, startup, startup.founders[0]!, 'ai'); break; }
        catch (error) {
          if (!(error instanceof ApiError) || error.code !== 'AI_QUOTA_EXCEEDED' || attempt >= 3 || !error.retryAfterSeconds || error.retryAfterSeconds > 300) throw error;
          console.log(`Shared allowance: waiting ${error.retryAfterSeconds}s`);
          for (let remaining = error.retryAfterSeconds; remaining > 0; remaining -= 30) {
            await delay(Math.min(30, remaining) * 1000 + 100);
            if (remaining > 30) console.log(`Allowance wait: ${remaining - 30}s remaining`);
          }
        }
      }
      results[index] = { company: item.company, project: item.project, accepted: true, elapsedMs: Date.now() - start,
        evidenceRetained: item.project ? draft.selectedProject?.name === item.project && draft.evidence.some(fact => fact.text.includes(item.work!)) : draft.evidence.some(fact => fact.text === item.headline),
        input: profile, subject: draft.subject, body: draft.body, generation: draft.generation, evidence: draft.evidence,
        ...(previous ? { previousAttempt: previous } : {}) };
    } catch (error) {
      results[index] = { company: item.company, project: item.project, accepted: false, expectedRejection: index === 5 && error instanceof ApiError && error.code === 'AI_INSUFFICIENT_EVIDENCE' && modelOutputs.length === 0, input: profile, elapsedMs: Date.now() - start, error: error instanceof Error ? error.message : String(error), modelOutputs, ...(previous ? { previousAttempt: previous } : {}) };
    }
    await save();
    console.log(`Completed ${index + 1}/${diverseCases.length}: ${results[index]!.accepted ? 'accepted' : results[index]!.expectedRejection ? 'rejected as expected without inference' : 'failed'}`);
  }
  if (results.some((result, index) => index === 5 ? !result.expectedRejection : !result.accepted || !result.evidenceRetained)) process.exitCode = 1;
} finally { service.close(); await ledger.close(); }
