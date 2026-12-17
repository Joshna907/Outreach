import type { Draft, Profile, ProfileInput, Startup } from '../../src/schemas.js';
import type { StartupMatch } from '../../src/matching.js';
export type { Draft, Profile, ProfileInput, Startup };
export type GenerationMode = 'auto' | 'ai' | 'template';
export type AiStatus = { provider?: string; available: boolean; reason: string | null; model: string };
export type Match = StartupMatch;
export type Extraction = {
  text: string; pages: number;
  method?: 'pdf-text-and-rules' | 'pdf-ocr-and-rules'; ocrPages?: number; ocrConfidence?: number;
  suggestedProfile: { name: string | null; skills: string[] };
  fieldEvidence: { field: string; value: string; excerpt: string }[];
};
export type ProfileFormData = {
  name: string; headline: string; skills: string; interests: string;
  targetRoles: string; preferredLocations: string;
  projects: { key: string; name: string; summary: string; skills: string }[];
};
export type DraftEdit = { subject: string; body: string; reviewed: boolean };
export type Route = { page: 'home' | 'profile' | 'matches' | 'drafts'; id?: string };

export const emptyForm = (): ProfileFormData => ({ name: '', headline: '', skills: '', interests: '', targetRoles: '', preferredLocations: '', projects: [] });
export const splitTags = (text: string) => [...new Map(text.split(',').map(s => s.trim()).filter(Boolean).map(s => [s.toLowerCase(), s])).values()];
export function fromProfile(profile: ProfileInput): ProfileFormData {
  return {
    name: profile.name, headline: profile.headline, skills: profile.skills.join(', '),
    interests: profile.interests.join(', '), targetRoles: profile.targetRoles.join(', '),
    preferredLocations: profile.preferredLocations.join(', '),
    projects: profile.projects.map((p, index) => ({ ...p, skills: p.skills.join(', '), key: `loaded-${index}` })),
  };
}
export function toProfile(form: ProfileFormData): ProfileInput {
  return {
    name: form.name.trim(), headline: form.headline.trim(), skills: splitTags(form.skills),
    interests: splitTags(form.interests), targetRoles: splitTags(form.targetRoles),
    preferredLocations: splitTags(form.preferredLocations),
    projects: form.projects.map(p => ({ name: p.name.trim(), summary: p.summary.trim(), skills: splitTags(p.skills) })),
  };
}
export const sampleProfile: ProfileInput = {
  name: 'Demo Candidate', headline: 'I build backend tools with TypeScript and Node.js.',
  skills: ['TypeScript', 'Node.js', 'PostgreSQL'], interests: ['payments', 'automation'],
  targetRoles: ['Backend Engineer'], preferredLocations: ['Bengaluru', 'Remote'],
  projects: [{ name: 'Task Queue', summary: 'Built a task queue for a personal workflow automation project.', skills: ['Node.js', 'PostgreSQL'] }],
};
export function readRoute(): Route {
  const [page, id] = window.location.hash.slice(1).split('/');
  if (page === 'how-it-works' || page === 'inside' || page === 'faq') return { page: 'home', id: page };
  let decoded: string | undefined;
  try { decoded = id ? decodeURIComponent(id) : undefined; } catch { /* Invalid deep link returns to the section list. */ }
  return { page: page === 'profile' || page === 'matches' || page === 'drafts' ? page : 'home', ...(decoded ? { id: decoded } : {}) };
}
export function safeUrl(value: string | null | undefined): string | undefined {
  try { const url = new URL(value ?? ''); return ['http:', 'https:'].includes(url.protocol) ? url.href : undefined; }
  catch { return undefined; }
}
