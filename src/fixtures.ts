import type { Startup } from './schemas.js';

// Fictional fixtures for deterministic tests only. Production uses catalog.ts.
// relevantRoles describe functional relevance, never evidence of an open vacancy.
export const demoStartups: Startup[] = [
  {
    id: 'demo-payments', name: 'Demo Payments', isDemo: true,
    description: 'We build payment workflow tools for small businesses.',
    sector: 'Fintech', location: 'Bengaluru',
    skills: ['TypeScript', 'Node.js', 'PostgreSQL'],
    interests: ['fintech', 'payments', 'automation'],
    relevantRoles: ['Backend Engineer', 'Full Stack Engineer'],
    website: 'https://payments.example', sources: [],
    founders: [{ id: 'demo-founder-payments', name: 'Demo Founder A', email: null,
      emailStatus: 'unknown', emailSource: null, mailboxStatus: 'not_checked' }],
  },
  {
    id: 'demo-careers', name: 'Demo Careers', isDemo: true,
    description: 'We build career discovery and candidate matching tools.',
    sector: 'Career Tech', location: 'Remote',
    skills: ['Python', 'React', 'PostgreSQL'],
    interests: ['careers', 'AI', 'hiring'],
    relevantRoles: ['Full Stack Engineer', 'ML Engineer'],
    website: 'https://careers.example', sources: [],
    founders: [{ id: 'demo-founder-careers', name: 'Demo Founder B', email: null,
      emailStatus: 'unknown', emailSource: null, mailboxStatus: 'not_checked' }],
  },
  {
    id: 'demo-devtools', name: 'Demo Devtools', isDemo: true,
    description: 'We build deployment and monitoring tools for developers.',
    sector: 'Developer Tools', location: 'Hyderabad',
    skills: ['Go', 'Docker', 'Kubernetes'],
    interests: ['infrastructure', 'open source', 'automation'],
    relevantRoles: ['Backend Engineer', 'Platform Engineer'],
    website: 'https://devtools.example', sources: [],
    founders: [{ id: 'demo-founder-devtools', name: 'Demo Founder C', email: null,
      emailStatus: 'unknown', emailSource: null, mailboxStatus: 'not_checked' }],
  },
];
