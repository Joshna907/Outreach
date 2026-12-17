import type { Filters, ProfileInput, Startup } from './schemas.js';
import { projectSkills } from './projects.js';

import { normalize } from './normalize.js';
export { normalize } from './normalize.js';
const unique = (values: readonly string[]) => [...new Map(values.map(v => [normalize(v), v.trim()])).values()];

export function filterStartups(startups: Startup[], filters: Filters): Startup[] {
  return startups.filter(startup =>
    (!filters.sector || normalize(startup.sector) === normalize(filters.sector)) &&
    (!filters.location || normalize(startup.location) === normalize(filters.location)) &&
    (!filters.role || startup.relevantRoles.some(role => normalize(role) === normalize(filters.role!))),
  );
}

export function scoreStartup(profile: ProfileInput, startup: Startup) {
  const dimensions = [
    { key: 'skills', label: 'Skill mentions in profile and projects', weight: 50, matchMode: 'coverage', wanted: [...profile.skills, ...profile.projects.flatMap(projectSkills)], available: startup.skills },
    { key: 'interests', label: 'Shared interests', weight: 25, matchMode: 'coverage', wanted: profile.interests, available: startup.interests },
    { key: 'roles', label: 'Relevant roles (not confirmed vacancies)', weight: 15, matchMode: 'any', wanted: profile.targetRoles, available: startup.relevantRoles },
    { key: 'location', label: 'Preferred location', weight: 10, matchMode: 'any', wanted: profile.preferredLocations, available: [startup.location] },
  ] as const;
  let weighted = 0;
  let totalWeight = 0;
  const reasons: string[] = [];
  const breakdown = dimensions.map(d => {
    const wanted = unique(d.wanted);
    const available = new Set(d.available.map(normalize));
    const matched = wanted.filter(v => available.has(normalize(v)));
    // Skills/interests measure coverage. Roles/locations are acceptable alternatives:
    // one match satisfies that preference, regardless of how many others are listed.
    const fraction = !wanted.length ? 0 : d.matchMode === 'any'
      ? Number(matched.length > 0)
      : matched.length / wanted.length;
    if (wanted.length) {
      totalWeight += d.weight;
      weighted += fraction * d.weight;
    }
    if (matched.length) reasons.push(`${d.label}: ${matched.join(', ')}`);
    return { dimension: d.key, label: d.label, matchMode: d.matchMode, fraction, matched, requested: wanted.length, weight: d.weight };
  });
  const score = totalWeight ? Math.round(weighted / totalWeight * 100) : 0;
  const projectEvidence = profile.projects.flatMap((project, index) => {
    const matchedSkills = unique(projectSkills(project)).filter(skill => startup.skills.some(available => normalize(available) === normalize(skill)));
    return matchedSkills.length ? [{ index, name: project.name, matchedSkills }] : [];
  });
  for (const project of projectEvidence) reasons.push(`Project evidence: ${project.name} mentions ${project.matchedSkills.join(', ')}`);
  return { startup, score, reasons, breakdown, projectEvidence };
}

export type StartupMatch = ReturnType<typeof scoreStartup>;

export function rankStartups(profile: ProfileInput, startups: Startup[], filters: Filters) {
  return filterStartups(startups, filters)
    .map(startup => scoreStartup(profile, startup))
    .filter(match => match.score > 0)
    .sort((a, b) => b.score - a.score || a.startup.id.localeCompare(b.startup.id))
    .slice(0, filters.limit ?? 20);
}
