import { createHash, randomBytes } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { Draft, Profile } from './schemas.js';
import { ApiError } from './errors.js';
import { BUDGET_SCHEMA, RESERVE_SQL, USAGE_SQL, reservationArgs, retrySeconds, type BudgetLimits } from './ai-budget.js';

export type StoreOptions = { maxDrafts?: number; maxWorkspaceBytes?: number; cleanupIntervalMs?: number };
export const MAX_WORKSPACE_DRAFTS = 100;
export const MAX_WORKSPACE_BYTES = 2 * 1024 * 1024;

type RecordRow = { payload: string };
const hash = (token: string) => createHash('sha256').update(token).digest('hex');

// Preserve old saved drafts without attributing historical inference to Groq.
export function readDraft(payload: string): Draft {
  const draft = JSON.parse(payload);
  if (draft.generator !== 'template') draft.generator = 'ai';
  if (draft.generation && !['groq', 'template'].includes(draft.generation.provider)) draft.generation.provider = 'legacy';
  return draft as Draft;
}

// Local development may use synchronous SQLite; hosted storage is asynchronous.
export type WorkspaceStore = {
  [K in keyof Store]: Store[K] extends (...args: infer A) => infer R ? (...args: A) => R | Promise<R> : never;
};

export class Store {
  private db: DatabaseSync;
  private cleanupTimer: ReturnType<typeof setInterval>;
  private maxDrafts: number;
  private maxBytes: number;
  constructor(path: string, options: StoreOptions = {}) {
    this.maxDrafts = options.maxDrafts ?? MAX_WORKSPACE_DRAFTS;
    this.maxBytes = options.maxWorkspaceBytes ?? MAX_WORKSPACE_BYTES;
    for (const limit of [this.maxDrafts, this.maxBytes, options.cleanupIntervalMs ?? 60_000]) {
      if (!Number.isSafeInteger(limit) || limit <= 0) throw new Error('Storage limits and cleanup interval must be positive integers.');
    }
    if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
    this.db = new DatabaseSync(path);
    this.db.exec(`
      PRAGMA foreign_keys = ON;
      PRAGMA journal_mode = WAL;
      PRAGMA busy_timeout = 5000;
      CREATE TABLE IF NOT EXISTS sessions (
        token_hash TEXT PRIMARY KEY, expires_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS profiles (
        owner TEXT PRIMARY KEY REFERENCES sessions(token_hash) ON DELETE CASCADE,
        payload TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS drafts (
        id TEXT PRIMARY KEY,
        owner TEXT NOT NULL REFERENCES sessions(token_hash) ON DELETE CASCADE,
        payload TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS drafts_owner ON drafts(owner);
    `);
    for (const sql of BUDGET_SCHEMA) this.db.exec(sql);
    this.purgeExpired();
    this.cleanupTimer = setInterval(() => {
      try { this.purgeExpired(); }
      catch { process.emitWarning('Workspace expiry cleanup failed; it will retry on the next interval.'); }
    }, options.cleanupIntervalMs ?? 60_000);
    this.cleanupTimer.unref();
  }
  private purgeExpired() {
    this.db.prepare('DELETE FROM ai_usage WHERE at <= ?').run(Date.now() - 86_400_000);
    this.db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(Date.now());
  }
  reserveAiBudget(tokens: number, limits: BudgetLimits) {
    const now = Date.now();
    const row = this.db.prepare(RESERVE_SQL).get(...reservationArgs(randomBytes(16).toString('hex'), now, tokens, limits));
    if (row) return { allowed: true, retryAfterSeconds: 0 };
    const usage = this.db.prepare(USAGE_SQL).get(now - 60_000, now - 60_000, now - 60_000, now - 86_400_000)!;
    return { allowed: false, retryAfterSeconds: retrySeconds(usage, tokens, limits, now) };
  }
  pauseAiBudget(untilMs: number) {
    this.db.prepare('INSERT INTO ai_cooldown VALUES (1, ?) ON CONFLICT(id) DO UPDATE SET until_ms = MAX(until_ms, excluded.until_ms)').run(untilMs);
  }
  assertCanCreateDraft(owner: string) {
    const row = this.db.prepare('SELECT COUNT(*) AS n FROM drafts WHERE owner = ?').get(owner) as { n: number };
    if (row.n >= this.maxDrafts) throw new ApiError(409, 'WORKSPACE_DRAFT_LIMIT', `This workspace has reached its ${this.maxDrafts}-draft limit. Delete a saved draft before creating another.`);
  }
  private checkBytes(owner: string, previous: string | undefined, next: string) {
    const row = this.db.prepare(`SELECT COALESCE(SUM(length(CAST(payload AS BLOB))), 0) AS bytes FROM (
      SELECT payload FROM profiles WHERE owner = ? UNION ALL SELECT payload FROM drafts WHERE owner = ?
    )`).get(owner, owner) as { bytes: number };
    if (row.bytes - Buffer.byteLength(previous ?? '') + Buffer.byteLength(next) > this.maxBytes) {
      throw new ApiError(413, 'WORKSPACE_STORAGE_LIMIT', 'This workspace has reached its storage limit. Delete saved drafts or shorten your profile before saving more data.');
    }
  }
  createSession() {
    const token = randomBytes(32).toString('hex');
    const expiresAt = Date.now() + 7 * 24 * 60 * 60 * 1000;
    this.db.prepare('INSERT INTO sessions VALUES (?, ?)').run(hash(token), expiresAt);
    return { token, expiresAt: new Date(expiresAt).toISOString() };
  }
  authenticate(token: string): string | null {
    const owner = hash(token);
    const session = this.db.prepare('SELECT expires_at FROM sessions WHERE token_hash = ?').get(owner) as { expires_at: number } | undefined;
    if (!session) return null;
    if (session.expires_at <= Date.now()) {
      this.deleteSession(owner);
      return null;
    }
    return owner;
  }
  sessionDetails(token: string) {
    const owner = this.authenticate(token);
    if (!owner) return undefined;
    const row = this.db.prepare('SELECT expires_at FROM sessions WHERE token_hash = ?').get(owner) as { expires_at: number };
    return { expiresAt: new Date(row.expires_at).toISOString() };
  }
  deleteSession(owner: string) {
    this.db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(owner);
  }
  getProfile(owner: string): Profile | undefined {
    const row = this.db.prepare('SELECT payload FROM profiles WHERE owner = ?').get(owner) as RecordRow | undefined;
    return row ? JSON.parse(row.payload) as Profile : undefined;
  }
  saveProfile(owner: string, profile: Profile) {
    const payload = JSON.stringify(profile);
    const old = this.db.prepare('SELECT payload FROM profiles WHERE owner = ?').get(owner) as RecordRow | undefined;
    this.checkBytes(owner, old?.payload, payload);
    this.db.prepare('INSERT INTO profiles VALUES (?, ?) ON CONFLICT(owner) DO UPDATE SET payload = excluded.payload')
      .run(owner, payload);
  }
  saveDraft(owner: string, draft: Draft) {
    const payload = JSON.stringify(draft);
    const old = this.db.prepare('SELECT payload FROM drafts WHERE owner = ? AND id = ?').get(owner, draft.id) as RecordRow | undefined;
    if (!old) this.assertCanCreateDraft(owner);
    this.checkBytes(owner, old?.payload, payload);
    this.db.prepare('INSERT INTO drafts VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET payload = excluded.payload WHERE drafts.owner = excluded.owner')
      .run(draft.id, owner, payload);
  }
  getDraft(owner: string, id: string): Draft | undefined {
    const row = this.db.prepare('SELECT payload FROM drafts WHERE owner = ? AND id = ?').get(owner, id) as RecordRow | undefined;
    return row ? readDraft(row.payload) : undefined;
  }
  listDrafts(owner: string, limit: number, offset: number): Draft[] {
    const rows = this.db.prepare('SELECT payload FROM drafts WHERE owner = ? ORDER BY rowid DESC LIMIT ? OFFSET ?')
      .all(owner, limit, offset) as RecordRow[];
    return rows.map(row => readDraft(row.payload));
  }
  deleteDraft(owner: string, id: string) {
    return this.db.prepare('DELETE FROM drafts WHERE owner = ? AND id = ?').run(owner, id).changes > 0;
  }
  close() { clearInterval(this.cleanupTimer); this.db.close(); }
}
