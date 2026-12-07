import type { Filters, ProfileInput, Startup } from './schemas.js';

const aliases: Record<string, string> = {
  node: 'nodejs', 'node.js': 'nodejs', 'node js': 'nodejs', nodejs: 'nodejs',
  ts: 'typescript', js: 'javascript', 'react.js': 'react', reactjs: 'react',
  postgres: 'postgresql', k8s: 'kubernetes', golang: 'go',
  bangalore: 'bengaluru', 'full-stack engineer': 'full stack engineer',
};
export function normalize(value: string): string {
  const clean = value.trim().toLowerCase().replace(/\s+/g, ' ');
  return aliases[clean] ?? clean;
}
const unique = (values: string[]) => [...new Map(values.map(v => [normalize(v), v.trim()])).values()];

export function filterStartups(startups: Startup[], filters: Filters): Startup[] {
  return startups.filter(startup =>
    (!filters.sector || normalize(startup.sector) === normalize(filters.sector)) &&
    (!filters.location || normalize(startup.location) === normalize(filters.location)) &&
    (!filters.role || startup.relevantRoles.some(role => normalize(role) === normalize(filters.role!))),
  );
}

export function scoreStartup(profile: ProfileInput, startup: Startup) {
  const dimensions = [
    { key: 'skills', label: 'Relevant skills', weight: 50, wanted: profile.skills, available: startup.skills },
    { key: 'interests', label: 'Shared interests', weight: 25, wanted: profile.interests, available: startup.interests },
    { key: 'roles', label: 'Relevant roles (not confirmed vacancies)', weight: 15, wanted: profile.targetRoles, available: startup.relevantRoles },
    { key: 'location', label: 'Preferred location', weight: 10, wanted: profile.preferredLocations, available: [startup.location] },
  ];
  let weighted = 0;
  let totalWeight = 0;
  const reasons: string[] = [];
  const breakdown = dimensions.map(d => {
    const wanted = unique(d.wanted);
    const available = new Set(d.available.map(normalize));
    const matched = wanted.filter(v => available.has(normalize(v)));
    const fraction = wanted.length ? matched.length / wanted.length : 0;
    if (wanted.length) {
      totalWeight += d.weight;
      weighted += fraction * d.weight;
    }
    if (matched.length) reasons.push(`${d.label}: ${matched.join(', ')}`);
    return { dimension: d.key, matched, requested: wanted.length, weight: d.weight };
  });
  const score = totalWeight ? Math.round(weighted / totalWeight * 100) : 0;
  return { startup, score, reasons, breakdown };
}

export function rankStartups(profile: ProfileInput, startups: Startup[], filters: Filters) {
  return filterStartups(startups, filters)
    .map(startup => scoreStartup(profile, startup))
    .filter(match => match.score > 0)
    .sort((a, b) => b.score - a.score || a.startup.id.localeCompare(b.startup.id))
    .slice(0, filters.limit ?? 20);
}
