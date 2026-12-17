import type { AiStatus } from './model.js';

export function aiPresentation(ai: AiStatus | null, checking: boolean) {
  if (checking) return { label: 'Checking AI…', message: 'Checking the AI connection. You can add your background while this completes.' };
  if (!ai) return { label: 'AI status unknown', message: 'We could not check AI availability. Try again, or continue with a template draft.' };
  if (ai.available) return { label: 'AI connected', message: 'Choose a project from your profile to prepare an introduction, then review and edit the draft. Shared usage limits may apply.' };
  if (ai.reason === 'disabled') return { label: 'AI turned off', message: 'AI drafting is turned off. You can still create and edit template drafts.' };
  if (ai.reason === 'quota_exceeded') return { label: 'AI limit reached', message: 'The AI service is temporarily rate-limited. Try again later or create a template draft.' };
  if (ai.reason === 'model_not_found') return { label: 'AI model unavailable', message: 'The configured AI model is unavailable. Template drafting is still available.' };
  return { label: 'AI unavailable', message: 'AI drafting is unavailable right now. You can still create and edit a template draft.' };
}
