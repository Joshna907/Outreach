import type { ProfileInput, Startup } from './schemas.js';
import { normalize } from './normalize.js';

// Explicit mentions only, never inferred proficiency. Boundaries avoid Go in "ongoing".
const technologies = [
  ['Node.js', /\bnode(?:\.js|js| js)?\b/i], ['TypeScript', /\btypescript\b/i],
  ['JavaScript', /\bjavascript\b/i], ['Python', /\bpython\b/i], ['React', /\breact(?:\.js|js)?\b/i],
  ['PostgreSQL', /\bpostgres(?:ql)?\b/i], ['Redis', /\bredis\b/i], ['Docker', /\bdocker\b/i],
  ['Kubernetes', /\b(?:kubernetes|k8s)\b/i], ['Go', /\b(?:golang|go language)\b/i],
  ['Rust', /\brust\b/i], ['Ruby', /\bruby\b/i], ['Vue', /\bvue(?:\.js|js)?\b/i],
] as const;
export function projectSkills(project: ProfileInput['projects'][number]) {
  const text = `${project.name} ${project.summary}`;
  return [...new Set([...project.skills, ...technologies.filter(([, pattern]) => pattern.test(text)).map(([skill]) => skill)])];
}
export function orderedProjects(profile: ProfileInput, startup: Startup) {
  const skills = new Set(startup.skills.map(normalize));
  return profile.projects.map((project, index) => ({ project, index,
    overlap: new Set(projectSkills(project).map(normalize).filter(skill => skills.has(skill))).size,
  })).sort((a, b) => b.overlap - a.overlap || a.index - b.index);
}
