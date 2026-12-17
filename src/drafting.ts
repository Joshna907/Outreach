import { randomUUID } from 'node:crypto';
import { normalize } from './matching.js';
import type { Draft, Profile, Startup } from './schemas.js';
import { orderedProjects } from './projects.js';

export function createDraft(profile: Profile, startup: Startup, founder: Startup['founders'][number], projectIndex?: number): Draft {
  const now = new Date().toISOString();
  const companySkills = new Set(startup.skills.map(normalize));
  const chosen = projectIndex === undefined ? orderedProjects(profile, startup)[0] : { project: profile.projects[projectIndex]!, index: projectIndex };
  const project = chosen?.project;
  const sharedSkills = profile.skills.filter(s => companySkills.has(normalize(s)));
  const context = `What caught my attention: ${startup.description}`;
  const contribution = project
    ? `One relevant project is ${project.name}: ${project.summary}`
    : sharedSkills.length
      ? `My skills include ${sharedSkills.join(', ')}.`
      : `My background: ${profile.headline}`;
  const role = profile.targetRoles[0];
  const ask = role
    ? `Would you be open to a brief conversation about whether my background could fit ${role} work at ${startup.name}?`
    : `Would you be open to a brief conversation about where I could contribute at ${startup.name}?`;
  return {
    id: randomUUID(), startupId: startup.id, founderId: founder.id,
    ...(chosen ? { selectedProject: { index: chosen.index, name: chosen.project.name, profileUpdatedAt: profile.updatedAt } } : {}),
    subject: `Exploring opportunities at ${startup.name}`,
    body: `Hi ${founder.name},\n\nI'm ${profile.name}. ${profile.headline}\n\n${context}\n\n${contribution}\n\n${ask}\n\nBest,\n${profile.name}`,
    status: 'draft', generator: 'template', isDemo: startup.isDemo,
    recipientEmail: founder.email, emailStatus: founder.emailStatus, mailboxStatus: 'not_checked',
    evidence: [
      { kind: 'profile', text: `${profile.name}: ${profile.headline}`, sourceUrl: null },
      { kind: 'startup', text: startup.description, sourceUrl: startup.sources[0]?.url ?? null },
      { kind: 'profile', text: contribution, sourceUrl: null },
    ],
    warnings: [
      ...(startup.isDemo ? ['Fictional demo company and founder; replace with researched data.'] : []),
      'Template draft, not AI generated. Review all claims before using.',
      'No mailbox deliverability check has been performed. No email will be sent.',
      ...(founder.emailNote ? [founder.emailNote] : []),
      ...(!founder.email ? ['Founder email has not been discovered.'] : []),
    ],
    createdAt: now, updatedAt: now,
  };
}
