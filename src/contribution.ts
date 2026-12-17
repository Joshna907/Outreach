import type { Profile, Startup } from './schemas.js';
import { normalize } from './normalize.js';
import { projectSkills } from './projects.js';

/** Reviewed future-work suggestions, never claims about company needs or past results. */
export function contributionFor(profile: Profile, startup: Startup, projectIndex?: number) {
  const project = projectIndex === undefined ? undefined : profile.projects[projectIndex];
  const candidate = project ? project.summary : profile.headline;
  const company = startup.description;
  const rules: [RegExp, RegExp, string][] = [
    [/\b(?:forms?|keyboard|validation|accessib\w*)\b/i, /internal|business applications|workflow|checkout/i,
      'build a small form-flow demo with keyboard navigation and validation, using dummy data, then review where users get stuck'],
    [/\b(?:\w*telemetry|trac(?:e|es|ing)|instrument\w*|latency|observability)\b/i, /observability|logs|metrics|monitoring|traces/i,
      'instrument a small demo service and compare traces for a successful request and a slow or failed request'],
    [/speech|transcrip|audio/i, /speech|language|translation/i,
      'put together a small transcription-evaluation notebook using public audio, with reproducible error examples and a clear scoring method'],
    [/onboarding|handoff|task.*owner|spreadsheet.*track/i, /onboarding|collaboration|project/i,
      'turn a sample onboarding process into a task-and-owner checklist, then test where a handoff could be missed'],
    [/\b(?:queues?|retri(?:es|ed)|retry|webhooks?|idempoten\w*)\b/i, /payment|checkout/i,
      'build a standalone payment-event simulation with duplicate events and failed retries, then document the recovery cases'],
    [/inventory|stock|reservation/i, /grocer|commerce|fulfilment|fulfillment/i,
      'simulate two orders competing for the same stock using dummy data, and document how reservations and cancellations behave'],
    [/checkout|form validation/i, /payment|checkout/i,
      'prototype a checkout flow with clear validation and retry states, using sample transactions'],
    [/budget|spending|categoris|categoriz/i, /consumer payment|wallet/i,
      'build a spending-category demo using sample transactions, including uncertain cases that need a user correction'],
    [/api client|playground|request failures/i, /payment|api|integration/i,
      'prepare a small request-failure playground with dummy responses and examples of recoverable and unrecoverable errors'],
    [/customer support|shared inbox|support conversation/i, /customer conversation|support workspace|shared inbox/i,
      'review a fictional support conversation and write a handoff checklist for the next agent, including what context is missing'],
  ];
  const specific = rules.find(([background, product]) => background.test(candidate) && product.test(company));
  if (specific) return specific[2];
  // A shared language can justify a modest standalone sample, never a claim of
  // product expertise. Project-specific checks exclude unrelated profile projects.
  const skills = project ? projectSkills(project) : profile.skills;
  const shared = skills.filter(skill => startup.skills.some(tag => normalize(tag) === normalize(skill)));
  if (shared.length) return `prepare a small standalone example in ${shared[0]} with dummy inputs and documented edge cases, then discuss whether it relates to your product`;
  return null;
}
