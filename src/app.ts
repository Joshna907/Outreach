import Fastify, { type FastifyError, type FastifyRequest } from 'fastify';
import cors from '@fastify/cors';
import cookie from '@fastify/cookie';
import rateLimit from '@fastify/rate-limit';
import swagger from '@fastify/swagger';
import swaggerUi from '@fastify/swagger-ui';
import multipart from '@fastify/multipart';
import staticFiles from '@fastify/static';
import { Type } from '@sinclair/typebox';
import type { TypeBoxTypeProvider } from '@fastify/type-provider-typebox';
import { AiDraftService, type AiOptions } from './ai.js';
import { budgetFromEnv, createBudgetedGroqFetcher } from './groq.js';
import { researchedStartups } from './catalog.js';
import type { Startup } from './schemas.js';
import { filterStartups, rankStartups } from './matching.js';
import { DraftInputSchema, DraftPatchSchema, FiltersSchema, ProfileInputSchema } from './schemas.js';
import { openStore, type DatabaseOptions } from './storage.js';
import { ApiError } from './errors.js';
import { extractPdf, MAX_RESUME_BYTES, suggestProfile } from './resume.js';
import { readFile } from 'node:fs/promises';
import { readResumeUpload } from './upload.js';
import type { StoreOptions } from './store.js';
import { CSP, assertBrowserOrigin, assertCsrf, cookieName, csrfFor, sessionToken, trustLocalProxy } from './security.js';

export async function buildApp(options: DatabaseOptions & {
  startups?: Startup[];
  logger?: boolean;
  corsOrigin?: string;
  ai?: AiOptions;
  staticDirectory?: string;
  storage?: StoreOptions;
  uploadTimeoutMs?: number;
  uploadIdleTimeoutMs?: number;
  trustLocalProxy?: boolean;
} = {}) {
  const app = Fastify({
    logger: options.logger ? { redact: ['req.headers.authorization', 'req.headers.cookie', 'req.headers["x-csrf-token"]', 'res.headers["set-cookie"]'] } : false,
    trustProxy: options.trustLocalProxy ? trustLocalProxy : false,
    bodyLimit: 128 * 1024,
    requestTimeout: 60_000,
    connectionTimeout: 120_000,
    ajv: { customOptions: { removeAdditional: false } },
  }).withTypeProvider<TypeBoxTypeProvider>();
  const startups = options.startups ?? researchedStartups;
  const dataset = startups.every(startup => startup.isDemo) ? 'demo' : 'researched';
  const store = await openStore(options);
  const ai = new AiDraftService({ ...options.ai, fetcher: options.ai?.fetcher ?? createBudgetedGroqFetcher(store, budgetFromEnv(process.env)) });
  app.addHook('onClose', async () => { ai.close(); await store.close(); });
  app.addHook('onSend', async (request, reply) => {
    reply.header('Cache-Control', 'no-store');
    reply.header('X-Content-Type-Options', 'nosniff');
    reply.header('Referrer-Policy', 'no-referrer');
    reply.header('X-Frame-Options', 'DENY');
    reply.header('Content-Security-Policy', CSP);
    reply.header('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    if (request.protocol === 'https') reply.header('Strict-Transport-Security', 'max-age=31536000');
  });
  const devOrigin = options.corsOrigin ?? 'http://localhost:5173';
  await app.register(cookie);
  await app.register(cors, { origin: devOrigin, credentials: true, methods: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'] });
  await app.register(rateLimit, {
    max: 120, timeWindow: '1 minute', ipv6Subnet: 64,
    keyGenerator: async request => {
      const token = sessionToken(request);
      const owner = token ? await store.authenticate(token) : null;
      return owner ? `workspace:${owner}` : `ip:${rateLimit.normalizeIP(request.ip, 64)}`;
    },
  });
  await app.register(multipart, {
    limits: { fileSize: MAX_RESUME_BYTES, files: 1, fields: 0, parts: 1 },
  });
  if (options.staticDirectory) await app.register(staticFiles, {
    root: options.staticDirectory, wildcard: false, decorateReply: false,
  });
  await app.register(swagger, {
    transform: ({ schema, url }) => ({
      schema: url === '/v1/resume/extract' ? {
        ...schema,
        body: { type: 'object', required: ['file'], properties: { file: { type: 'string', format: 'binary' } } },
      } : schema,
      url,
    }),
    openapi: {
      info: {
        title: 'Proofr Outreach Backend', version: '0.1.0',
        description: 'Small sourced Indian startup research sample. Groq API drafting with explicit template fallback; no sending or mailbox verification.',
      },
      components: { securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer' }, cookieAuth: { type: 'apiKey', in: 'cookie', name: '__Host-outreach_session' } } },
    },
  });
  await app.register(swaggerUi, { routePrefix: '/docs' });

  app.setErrorHandler<FastifyError>((error, _request, reply) => {
    if (error instanceof ApiError) {
      if (error.retryAfterSeconds) reply.header('Retry-After', String(error.retryAfterSeconds));
      return reply.code(error.statusCode).send({ error: { code: error.code, message: error.message, ...(error.retryAfterSeconds ? { retryAfterSeconds: error.retryAfterSeconds } : {}) } });
    }
    const status = error.statusCode ?? 500;
    if (status >= 500) app.log.error(error);
    return reply.code(status).send({
      error: {
        code: error.validation ? 'VALIDATION_ERROR' : status < 500 ? 'REQUEST_ERROR' : 'INTERNAL_ERROR',
        message: status < 500 ? error.message : 'An unexpected error occurred.',
      },
    });
  });
  app.setNotFoundHandler((_request, reply) => reply.code(404).send({
    error: { code: 'NOT_FOUND', message: 'Route not found.' },
  }));

  const owners = new WeakMap<FastifyRequest, string>();
  const secured: { security: Record<string, string[]>[]; tags: string[] } = { security: [{ bearerAuth: [] }, { cookieAuth: [] }], tags: ['Workspace'] };
  const authenticated = async (request: FastifyRequest) => {
    const token = sessionToken(request);
    const owner = token ? await store.authenticate(token) : null;
    if (!owner) throw new ApiError(401, 'UNAUTHORIZED', 'Create a session and pass its token as Authorization: Bearer <token>.');
    if (token && !request.headers.authorization && !['GET', 'HEAD', 'OPTIONS'].includes(request.method)) assertCsrf(request, token, devOrigin);
    owners.set(request, owner);
  };
  const ownerOf = (request: FastifyRequest) => {
    const owner = owners.get(request);
    if (!owner) throw new ApiError(401, 'UNAUTHORIZED', 'Session required.');
    return owner;
  };
  const profileOf = async (owner: string) => {
    const profile = await store.getProfile(owner);
    if (!profile) throw new ApiError(409, 'PROFILE_REQUIRED', 'Save your profile with PUT /v1/profile first.');
    return profile;
  };
  const startupOf = (id: string) => {
    const startup = startups.find(s => s.id === id);
    if (!startup) throw new ApiError(404, 'STARTUP_NOT_FOUND', 'Startup not found.');
    return startup;
  };
  const idParams = Type.Object({ id: Type.String({ minLength: 1, maxLength: 100 }) }, { additionalProperties: false });

  let activeExtractions = 0;
  app.post('/v1/resume/extract', {
    onRequest: authenticated,
    config: { rateLimit: { max: 10, timeWindow: '1 minute' } },
    schema: {
      ...secured, summary: 'Extract a PDF resume for review; does not save the profile',
      description: 'Upload exactly one file named file. PDF only, max 5 MiB and 10 pages. English OCR handles up to three image-only pages; review recognition errors before saving. Uploaded files and extracted text are not persisted.',
      consumes: ['multipart/form-data'],
    },
  }, async (request, reply) => {
    if (!request.isMultipart()) throw new ApiError(415, 'PDF_UPLOAD_REQUIRED', 'Upload a PDF using multipart/form-data with a file field named file.');
    if (activeExtractions >= 2) throw new ApiError(503, 'PDF_BUSY', 'PDF extraction is busy. Try again shortly.');
    activeExtractions++;
    try {
      let upload: { data: Buffer; name: string; mime: string; field: string } | undefined;
      try {
        upload = await readResumeUpload(request, options.uploadTimeoutMs, options.uploadIdleTimeoutMs);
      } catch (error) {
        if (error instanceof ApiError && error.code === 'PDF_UPLOAD_TIMEOUT') {
          // Deliver a useful 408 response, then close the incomplete request so its
          // multipart reader and socket cannot continue consuming resources.
          reply.header('Connection', 'close');
          // Drain briefly while the 408 response is flushed. Destroying a socket
          // immediately at finish can reset a still-writing client's response.
          request.raw.resume();
          reply.raw.once('finish', () => {
            const cleanup = setTimeout(() => request.raw.destroy(), 250);
            cleanup.unref();
            request.raw.once('close', () => clearTimeout(cleanup));
          });
        }
        const code = (error as { code?: string }).code;
        if (code === 'FST_REQ_FILE_TOO_LARGE') throw new ApiError(413, 'PDF_TOO_LARGE', 'PDF files must be 5 MiB or smaller.');
        if (code && ['FST_FILES_LIMIT', 'FST_FIELDS_LIMIT', 'FST_PARTS_LIMIT'].includes(code)) {
          throw new ApiError(400, 'PDF_UPLOAD_INVALID', 'Upload exactly one PDF file and no extra fields.');
        }
        throw error;
      }
      if (!upload || upload.field !== 'file') throw new ApiError(400, 'PDF_UPLOAD_INVALID', 'Upload one PDF using the field name file.');
      if (!/\.pdf$/i.test(upload.name) || !['application/pdf', 'application/octet-stream'].includes(upload.mime)
        || upload.data.subarray(0, 5).toString('ascii') !== '%PDF-') {
        throw new ApiError(415, 'PDF_ONLY', 'Only PDF files are supported. Renaming a different file to .pdf is not enough.');
      }
      const extracted = await extractPdf(upload.data);
      return {
        text: extracted.text, pages: extracted.pages,
        ...(extracted.ocrPages ? { ocrPages: extracted.ocrPages, ocrConfidence: extracted.ocrConfidence } : {}),
        ...suggestProfile(extracted.text),
        requiresReview: true,
        profileSaved: false,
        method: extracted.method ?? 'pdf-text-and-rules',
        warnings: [
          ...(extracted.ocrPages ? ['English OCR was used for image-only pages. Names, punctuation, numbers, columns and skill spellings may be wrong. Check every extracted detail before saving.'] : []),
          'Review the text against your resume. Columns, tables, and unusual fonts may affect reading order.',
          'Name and skills are tentative rule-based suggestions, not verified facts. Skill mentions do not prove proficiency.',
          'Headline, career preferences, and projects must be completed by you. Nothing has been saved to your profile.',
        ],
      };
    } finally {
      activeExtractions--;
    }
  });

  app.get('/health', { schema: { tags: ['System'], summary: 'Check backend readiness' } }, async () => ({
    status: 'ok', dataset, drafting: ai.enabled ? 'groq-with-template-fallback' : 'template', sendingEnabled: false,
  }));

  app.get('/v1/ai/status', {
    schema: { tags: ['System'], summary: 'Check whether the configured local AI model is available' },
  }, async () => ai.status());

  app.get('/v1/research', {
    schema: { tags: ['Startups'], summary: 'Read the dated public-address syntax and DNS evidence report; not mailbox verification' },
  }, async (_request, reply) => {
    try {
      return JSON.parse(await readFile(new URL('../research/email-checks.json', import.meta.url), 'utf8'));
    } catch {
      return reply.code(503).send({ error: { code: 'RESEARCH_REPORT_UNAVAILABLE', message: 'The saved research report is unavailable. Source evidence remains on each company page.' } });
    }
  });

  app.post('/v1/sessions', {
    onRequest: async request => assertBrowserOrigin(request, devOrigin),
    config: { rateLimit: { max: 10, timeWindow: '1 minute' } },
    schema: { tags: ['Session'], summary: 'Create an anonymous seven-day workspace', description: 'For compatibility with HTTP proxies, send an explicit empty JSON object: {}.' },
  }, async (_request, reply) => reply.code(201).send(await store.createSession()));

  app.get('/v1/browser-session', {
    onRequest: authenticated,
    schema: { tags: ['Session'], summary: 'Restore an HttpOnly browser session and obtain its CSRF token' },
  }, async request => {
    const token = sessionToken(request)!;
    return { ...await store.sessionDetails(token), csrfToken: csrfFor(token) };
  });
  app.post('/v1/browser-session', {
    onRequest: async request => assertBrowserOrigin(request, devOrigin),
    config: { rateLimit: { max: 10, timeWindow: '1 minute' } },
    schema: { tags: ['Session'], summary: 'Create or migrate a browser workspace; authentication secret is returned only in an HttpOnly cookie' },
  }, async (request, reply) => {
    let token = sessionToken(request);
    let details = token ? await store.sessionDetails(token) : undefined;
    if (request.headers.authorization && !details) throw new ApiError(401, 'UNAUTHORIZED', 'The old workspace has expired.');
    const created = !details;
    if (!details) { const session = await store.createSession(); token = session.token; details = { expiresAt: session.expiresAt }; }
    reply.setCookie(cookieName(request), token!, { path: '/', httpOnly: true, secure: request.protocol === 'https', sameSite: 'strict', expires: new Date(details.expiresAt) });
    return reply.code(created ? 201 : 200).send({ ...details, csrfToken: csrfFor(token!) });
  });

  app.delete('/v1/session', {
    preHandler: authenticated,
    schema: { ...secured, summary: 'Delete this session and all its profiles and drafts' },
  }, async (request, reply) => {
    await store.deleteSession(ownerOf(request));
    reply.clearCookie(cookieName(request), { path: '/', secure: request.protocol === 'https', httpOnly: true, sameSite: 'strict' });
    return reply.code(204).send();
  });

  app.put('/v1/profile', {
    preHandler: authenticated,
    schema: { ...secured, summary: 'Create or replace your profile', body: ProfileInputSchema },
  }, async request => {
    const profile = { ...request.body, updatedAt: new Date().toISOString() };
    await store.saveProfile(ownerOf(request), profile);
    return profile;
  });
  app.get('/v1/profile', {
    preHandler: authenticated, schema: { ...secured, summary: 'Read your saved profile' },
  }, async request => profileOf(ownerOf(request)));

  app.get('/v1/startups', {
    schema: { tags: ['Startups'], summary: 'Browse researched Indian startups', querystring: FiltersSchema },
  }, async request => ({
    dataset,
    startups: filterStartups(startups, request.query).slice(0, request.query.limit ?? 20),
  }));
  app.get('/v1/startups/:id', {
    schema: { tags: ['Startups'], summary: 'Read startup and founder details', params: idParams },
  }, async request => startupOf(request.params.id));

  app.get('/v1/matches', {
    preHandler: authenticated,
    schema: { ...secured, summary: 'Rank startups against your saved profile', querystring: FiltersSchema },
  }, async request => ({
    dataset,
    scoreMeaning: 'Weighted fit from 0 to 100: skills and interests use proportional tag overlap; any acceptable role or location earns that preference\'s full weight. Empty preferences are excluded. Not a hiring probability; zero-score results are omitted.',
    matches: rankStartups(await profileOf(ownerOf(request)), startups, request.query),
  }));

  app.post('/v1/drafts', {
    preHandler: authenticated,
    config: { rateLimit: { max: 10, timeWindow: '1 minute' } },
    schema: {
      ...secured, summary: 'Create an editable email draft; never sends', body: DraftInputSchema,
      description: 'auto tries Groq AI and labels any template fallback; ai requires a valid model result and returns an error on failure; template skips AI.',
    },
  }, async (request, reply) => {
    const owner = ownerOf(request);
    const profile = await profileOf(owner);
    if (request.body.projectIndex !== undefined) {
      if (!profile.projects[request.body.projectIndex]) throw new ApiError(400, 'PROJECT_NOT_FOUND', 'Choose a project from your saved profile.');
      if (request.body.profileUpdatedAt !== profile.updatedAt) throw new ApiError(409, 'PROFILE_CHANGED', 'Your saved profile changed. Reload it and choose the project again.');
    }
    const startup = startupOf(request.body.startupId);
    const founder = startup.founders.find(f => f.id === request.body.founderId);
    if (!founder) throw new ApiError(404, 'FOUNDER_NOT_FOUND', 'Founder does not belong to this startup.');
    if (ai.enabled && request.body.generationMode !== 'template' && !request.body.externalAiConsent) {
      throw new ApiError(400, 'AI_CONSENT_REQUIRED', 'Allow sharing selected profile and project text with the external inference provider, or choose template mode.');
    }
    await store.assertCanCreateDraft(owner);
    const draft = await ai.draft(profile, startup, founder, request.body.generationMode ?? 'auto', request.body.projectIndex);
    // Generation may take time; do not write if this session was deleted meanwhile.
    await authenticated(request);
    await store.saveDraft(owner, draft);
    return reply.code(201).send(draft);
  });
  app.get('/v1/drafts', {
    preHandler: authenticated,
    schema: {
      ...secured, summary: 'List your saved drafts, newest first',
      querystring: Type.Object({
        limit: Type.Optional(Type.Integer({ minimum: 1, maximum: 100, default: 20 })),
        offset: Type.Optional(Type.Integer({ minimum: 0, default: 0 })),
      }, { additionalProperties: false }),
    },
  }, async request => ({ drafts: await store.listDrafts(ownerOf(request), request.query.limit ?? 20, request.query.offset ?? 0) }));
  app.get('/v1/drafts/:id', {
    preHandler: authenticated, schema: { ...secured, summary: 'Read a saved draft', params: idParams },
  }, async request => {
    const draft = await store.getDraft(ownerOf(request), request.params.id);
    if (!draft) throw new ApiError(404, 'DRAFT_NOT_FOUND', 'Draft not found.');
    return draft;
  });
  app.patch('/v1/drafts/:id', {
    preHandler: authenticated,
    schema: { ...secured, summary: 'Edit subject, body, or review status', params: idParams, body: DraftPatchSchema },
  }, async request => {
    const owner = ownerOf(request);
    const draft = await store.getDraft(owner, request.params.id);
    if (!draft) throw new ApiError(404, 'DRAFT_NOT_FOUND', 'Draft not found.');
    const textChanged = request.body.subject !== undefined || request.body.body !== undefined;
    const updated = {
      ...draft, ...request.body,
      status: request.body.status ?? (textChanged ? 'draft' : draft.status),
      updatedAt: new Date().toISOString(),
    };
    await store.saveDraft(owner, updated);
    return updated;
  });
  app.delete('/v1/drafts/:id', {
    preHandler: authenticated, schema: { ...secured, summary: 'Delete a saved draft', params: idParams },
  }, async (request, reply) => {
    if (!await store.deleteDraft(ownerOf(request), request.params.id)) {
      throw new ApiError(404, 'DRAFT_NOT_FOUND', 'Draft not found.');
    }
    return reply.code(204).send();
  });

  await app.ready();
  return app;
}
