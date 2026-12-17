import { Type, type Static } from '@sinclair/typebox';

const strict = { additionalProperties: false };
const text = (maxLength: number) => Type.String({ minLength: 1, maxLength, pattern: '\\S' });
const tags = Type.Array(text(80), { maxItems: 30, uniqueItems: true });

export const ProjectSchema = Type.Object({
  name: text(120),
  summary: text(1200),
  skills: tags,
}, strict);

export const ProfileInputSchema = Type.Object({
  name: text(100),
  headline: text(240),
  skills: Type.Array(text(80), { minItems: 1, maxItems: 30, uniqueItems: true }),
  interests: tags,
  targetRoles: tags,
  preferredLocations: tags,
  projects: Type.Array(ProjectSchema, { maxItems: 10 }),
}, strict);

export type ProfileInput = Static<typeof ProfileInputSchema>;
export type Profile = ProfileInput & { updatedAt: string };

export const FiltersSchema = Type.Object({
  sector: Type.Optional(text(80)),
  location: Type.Optional(text(80)),
  role: Type.Optional(text(80)),
  limit: Type.Optional(Type.Integer({ minimum: 1, maximum: 50, default: 20 })),
}, strict);
export type Filters = Static<typeof FiltersSchema>;

export const StartupSchema = Type.Object({
  id: text(100),
  name: text(120),
  description: text(1200),
  sector: text(80),
  location: text(80),
  skills: tags,
  interests: tags,
  relevantRoles: tags,
  website: Type.String({ format: 'uri' }),
  isDemo: Type.Boolean(),
  researchedAt: Type.Optional(text(40)),
  selectionReason: Type.Optional(text(700)),
  skillEvidenceNote: Type.Optional(text(700)),
  sources: Type.Array(Type.Object({
    url: Type.String({ format: 'uri' }),
    note: text(500),
  }, strict)),
  founders: Type.Array(Type.Object({
    id: text(100),
    name: text(120),
    email: Type.Union([Type.String({ format: 'email' }), Type.Null()]),
    emailStatus: Type.Union([
      Type.Literal('unknown'), Type.Literal('inferred'), Type.Literal('published'),
    ]),
    emailSource: Type.Union([Type.String({ format: 'uri' }), Type.Null()]),
    mailboxStatus: Type.Literal('not_checked'),
    emailNote: Type.Optional(text(700)),
  }, strict), { minItems: 1 }),
}, strict);
export type Startup = Static<typeof StartupSchema>;

export const DraftInputSchema = Type.Object({
  startupId: text(100), founderId: text(100),
  projectIndex: Type.Optional(Type.Integer({ minimum: 0, maximum: 9 })),
  profileUpdatedAt: Type.Optional(text(40)),
  externalAiConsent: Type.Optional(Type.Boolean()),
  generationMode: Type.Optional(Type.Union([
    Type.Literal('auto'), Type.Literal('ai'), Type.Literal('template'),
  ], { default: 'auto' })),
}, strict);
export const DraftPatchSchema = Type.Object({
  subject: Type.Optional(text(200)),
  body: Type.Optional(text(10000)),
  status: Type.Optional(Type.Union([
    Type.Literal('draft'), Type.Literal('reviewed'), Type.Literal('archived'),
  ])),
}, { ...strict, minProperties: 1 });
export type DraftPatch = Static<typeof DraftPatchSchema>;
export type Draft = {
  selectedProject?: { index: number; name: string; profileUpdatedAt: string };
  id: string;
  startupId: string;
  founderId: string;
  subject: string;
  body: string;
  status: 'draft' | 'reviewed' | 'archived';
  generator: 'template' | 'ai';
  generation?: {
    groundingMode?: 'extractive-v1' | 'extractive-v2';
    requestedMode: import('./ai.js').GenerationMode;
    provider: 'template' | 'groq' | 'legacy';
    model: string | null;
    fallbackReason: import('./ai.js').AiFailure | null;
    elapsedMs: number;
  };
  isDemo: boolean;
  recipientEmail: string | null;
  emailStatus: Startup['founders'][number]['emailStatus'];
  mailboxStatus: 'not_checked';
  evidence: { id?: string; kind: 'profile' | 'startup'; text: string; sourceUrl: string | null }[];
  warnings: string[];
  createdAt: string;
  updatedAt: string;
};
