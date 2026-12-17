import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildApp } from '../src/app.js';
import { demoStartups } from '../src/fixtures.js';
import { filterStartups, rankStartups, scoreStartup } from '../src/matching.js';
import type { ProfileInput } from '../src/schemas.js';

const startup = demoStartups[0]!;
const profile: ProfileInput = {
  name: 'Matching Test', headline: 'I build backend tools.',
  skills: ['TypeScript', 'Node.js', 'PostgreSQL'], interests: ['payments'],
  targetRoles: ['Backend Engineer'], preferredLocations: ['Bengaluru'], projects: [],
};

test('adding acceptable locations or roles preserves a perfect match instead of penalising flexibility', () => {
  assert.equal(scoreStartup(profile, startup).score, 100);
  for (const alternatives of [
    { preferredLocations: ['Bengaluru', 'Remote'] },
    { targetRoles: ['Backend Engineer', 'ML Engineer'] },
    { targetRoles: ['ML Engineer', 'Backend Engineer'], preferredLocations: ['Remote', 'Bengaluru'] },
    { targetRoles: ['Backend Engineer', 'Full Stack Engineer', 'ML Engineer'], preferredLocations: ['Bengaluru', 'Remote', 'Hyderabad'] },
  ]) {
    const result = scoreStartup({ ...profile, ...alternatives }, startup);
    assert.equal(result.score, 100);
    for (const dimension of result.breakdown.filter(item => item.matchMode === 'any')) assert.equal(dimension.fraction, 1);
  }
});

test('unmatched alternatives earn zero preference points; adding a matching option earns its full weight', () => {
  const unmatched = { ...profile, targetRoles: ['ML Engineer'], preferredLocations: ['Remote'] };
  const result = scoreStartup(unmatched, startup);
  assert.equal(result.score, 75);
  assert.equal(result.breakdown.find(item => item.dimension === 'roles')?.fraction, 0);
  assert.equal(result.breakdown.find(item => item.dimension === 'location')?.fraction, 0);
  assert.equal(scoreStartup({ ...unmatched, targetRoles: ['ML Engineer', 'Backend Engineer'] }, startup).score, 90);
  assert.equal(scoreStartup({ ...unmatched, preferredLocations: ['Remote', 'Bengaluru'] }, startup).score, 85);
  // A city's presence is not evidence that a startup offers remote work.
  assert.deepEqual(result.breakdown.find(item => item.dimension === 'location')?.matched, []);
});

test('skills and interests retain fractional coverage, and empty preference dimensions are excluded', () => {
  const result = scoreStartup({ ...profile, skills: ['Node.js', 'Rust'], interests: ['payments', 'healthcare'] }, startup);
  assert.equal(result.score, 63); // 25 + 12.5 + 15 + 10, rounded once.
  for (const item of result.breakdown.filter(item => item.matchMode === 'coverage')) assert.equal(item.fraction, 0.5);
  const skillsOnly = scoreStartup({ ...profile, skills: ['Node.js', 'Rust'], interests: [], targetRoles: [], preferredLocations: [] }, startup);
  assert.equal(skillsOnly.score, 50);
  assert.deepEqual(skillsOnly.breakdown.filter(item => item.requested === 0).map(item => item.fraction), [0, 0, 0]);
  assert.equal(scoreStartup({ ...profile, skills: ['Rust'], interests: [], targetRoles: [], preferredLocations: [] }, startup).score, 0);
});

test('aliases, duplicate values and preference order do not change scoring or award extra points', () => {
  const result = scoreStartup({ ...profile,
    skills: ['Node', 'Node.js', 'TypeScript', 'Postgres'],
    targetRoles: ['ML Engineer', 'Backend Engineer', ' backend engineer ', 'Full Stack Engineer'],
    preferredLocations: ['Remote', 'Bangalore', 'bengaluru'],
  }, startup);
  assert.equal(result.score, 100);
  assert.equal(result.breakdown.find(item => item.dimension === 'skills')?.requested, 3);
  assert.equal(result.breakdown.find(item => item.dimension === 'location')?.requested, 2);
  assert.equal(result.breakdown.find(item => item.dimension === 'roles')?.fraction, 1);
});

test('adding role/location alternatives never decreases a score; strict browse filters still apply', () => {
  const roles = ['Backend Engineer', 'Full Stack Engineer', 'ML Engineer'];
  const locations = ['Bengaluru', 'Remote', 'Hyderabad'];
  const subsets = (values: string[]) => Array.from({ length: 2 ** values.length - 1 }, (_, index) => values.filter((_, bit) => (index + 1) & (1 << bit)));
  for (const targetRoles of subsets(roles)) for (const preferredLocations of subsets(locations)) {
    const candidate = { ...profile, targetRoles, preferredLocations };
    const before = scoreStartup(candidate, startup).score;
    for (const role of roles) assert.ok(scoreStartup({ ...candidate, targetRoles: [...targetRoles, role] }, startup).score >= before);
    for (const location of locations) assert.ok(scoreStartup({ ...candidate, preferredLocations: [...preferredLocations, location] }, startup).score >= before);
  }
  const flexible = { ...profile, preferredLocations: locations, targetRoles: roles };
  assert.deepEqual(rankStartups(flexible, demoStartups, { location: 'Pune' }), []);
  assert.deepEqual(filterStartups(demoStartups, { role: 'Designer' }), []);
  assert.equal(rankStartups(flexible, demoStartups, { location: 'Bangalore', role: 'Backend Engineer' })[0]?.startup.id, startup.id);
});

test('matches API exposes the same preference satisfaction used for the total score', async t => {
  const app = await buildApp({ databasePath: ':memory:', startups: demoStartups, ai: { enabled: false } });
  t.after(() => app.close());
  const session = await app.inject({ method: 'POST', url: '/v1/sessions', payload: {} });
  const headers = { authorization: `Bearer ${session.json().token}` };
  const saved = await app.inject({ method: 'PUT', url: '/v1/profile', headers, payload: {
    ...profile, targetRoles: ['Backend Engineer', 'ML Engineer'], preferredLocations: ['Bengaluru', 'Remote'],
  } });
  assert.equal(saved.statusCode, 200);
  const response = await app.inject({ url: '/v1/matches', headers });
  assert.equal(response.statusCode, 200);
  assert.match(response.json().scoreMeaning, /any acceptable role or location/);
  const match = response.json().matches.find((item: { startup: { id: string } }) => item.startup.id === startup.id);
  assert.equal(match.score, 100);
  const location = match.breakdown.find((item: { dimension: string }) => item.dimension === 'location');
  assert.equal(location.requested, 2);
  assert.equal(location.matched.length, 1);
  assert.equal(location.matchMode, 'any');
  assert.equal(location.fraction, 1);
});
