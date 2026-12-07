import { buildApp } from '../src/app.js';

// Runs in memory; no server, API key, database file, or outgoing email required.
const app = await buildApp({ databasePath: ':memory:' });
try {
  const session = (await app.inject({ method: 'POST', url: '/v1/sessions' })).json();
  const headers = { authorization: `Bearer ${session.token}` };
  await app.inject({
    method: 'PUT', url: '/v1/profile', headers,
    payload: {
      name: 'Demo Candidate', headline: 'Backend developer interested in payment systems.',
      skills: ['TypeScript', 'Node.js', 'PostgreSQL'], interests: ['payments'],
      targetRoles: ['Backend Engineer'], preferredLocations: ['Bengaluru'],
      projects: [{ name: 'Workflow demo', summary: 'Built a task queue for a personal project.', skills: ['Node.js'] }],
    },
  });
  const matches = (await app.inject({ method: 'GET', url: '/v1/matches', headers })).json();
  const first = matches.matches[0].startup;
  const response = await app.inject({
    method: 'POST', url: '/v1/drafts', headers,
    payload: { startupId: first.id, founderId: first.founders[0].id },
  });
  if (response.statusCode !== 201) throw new Error(response.body);
  console.log(JSON.stringify({ matches, draft: response.json() }, null, 2));
} finally {
  await app.close();
}
