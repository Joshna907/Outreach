import { createHash, randomBytes } from 'node:crypto';
import type { Client, InStatement, Transaction } from '@libsql/client';
import type { Draft, Profile } from './schemas.js';
import { ApiError } from './errors.js';
import { BUDGET_SCHEMA, RESERVE_SQL, USAGE_SQL, reservationArgs, retrySeconds, type BudgetLimits } from './ai-budget.js';
import { MAX_WORKSPACE_BYTES, MAX_WORKSPACE_DRAFTS, readDraft, type StoreOptions, type WorkspaceStore } from './store.js';

const hash = (token: string) => createHash('sha256').update(token).digest('hex');
const unavailable = () => new ApiError(503, 'STORAGE_UNAVAILABLE', 'Workspace storage is temporarily unavailable. Please try again shortly.');

/** The remote database is the source of truth. There is deliberately no local cache/fallback. */
export class RemoteStore implements WorkspaceStore {
  private cleanupTimer?: ReturnType<typeof setInterval>;
  private maxDrafts: number;
  private maxBytes: number;
  private cleanup?: Promise<void>;

  private constructor(private client: Client, options: StoreOptions) {
    this.maxDrafts = options.maxDrafts ?? MAX_WORKSPACE_DRAFTS;
    this.maxBytes = options.maxWorkspaceBytes ?? MAX_WORKSPACE_BYTES;
    for (const limit of [this.maxDrafts, this.maxBytes, options.cleanupIntervalMs ?? 60_000]) {
      if (!Number.isSafeInteger(limit) || limit <= 0) throw new Error('Storage limits and cleanup interval must be positive integers.');
    }
  }

  static async open(client: Client, options: StoreOptions = {}) {
    const store = new RemoteStore(client, options);
    try {
      await client.batch([
        ...BUDGET_SCHEMA,
        'CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY, expires_at INTEGER NOT NULL)',
        'CREATE TABLE IF NOT EXISTS profiles (owner TEXT PRIMARY KEY REFERENCES sessions(token_hash) ON DELETE CASCADE, payload TEXT NOT NULL)',
        'CREATE TABLE IF NOT EXISTS drafts (id TEXT PRIMARY KEY, owner TEXT NOT NULL REFERENCES sessions(token_hash) ON DELETE CASCADE, payload TEXT NOT NULL)',
        'CREATE INDEX IF NOT EXISTS drafts_owner ON drafts(owner)',
        'CREATE INDEX IF NOT EXISTS sessions_expiry ON sessions(expires_at)',
      ], 'write');
      await store.purgeExpired();
      store.cleanupTimer = setInterval(() => {
        if (store.cleanup) return;
        store.cleanup = store.purgeExpired().catch(() => {
          process.emitWarning('Workspace expiry cleanup failed; it will retry on the next interval.');
        }).finally(() => { store.cleanup = undefined; });
      }, options.cleanupIntervalMs ?? 60_000);
      store.cleanupTimer.unref();
      return store;
    } catch {
      client.close();
      throw unavailable();
    }
  }

  private async execute(statement: InStatement) {
    try { return await this.client.execute(statement); }
    catch { throw unavailable(); }
  }

  // Explicit dependent deletes also work when a remote connection disables foreign_keys.
  private async purgeExpired() {
    const cutoff = Date.now();
    try {
      await this.client.batch([
        { sql: 'DELETE FROM ai_usage WHERE at <= ?', args: [cutoff - 86_400_000] },
        { sql: 'DELETE FROM drafts WHERE owner IN (SELECT token_hash FROM sessions WHERE expires_at <= ?)', args: [cutoff] },
        { sql: 'DELETE FROM profiles WHERE owner IN (SELECT token_hash FROM sessions WHERE expires_at <= ?)', args: [cutoff] },
        { sql: 'DELETE FROM sessions WHERE expires_at <= ?', args: [cutoff] },
      ], 'write');
    } catch { throw unavailable(); }
  }

  private async write<T>(owner: string, work: (tx: Transaction) => Promise<T>): Promise<T> {
    let tx: Transaction | undefined;
    try {
      tx = await this.client.transaction('write');
      const session = (await tx.execute({ sql: 'SELECT expires_at FROM sessions WHERE token_hash = ?', args: [owner] })).rows[0];
      if (!session || Number(session.expires_at) <= Date.now()) throw new ApiError(401, 'UNAUTHORIZED', 'This workspace has expired. Create a new workspace.');
      const value = await work(tx);
      await tx.commit();
      return value;
    } catch (error) {
      if (tx && !tx.closed) await tx.rollback().catch(() => {});
      if (error instanceof ApiError) throw error;
      throw unavailable();
    } finally { tx?.close(); }
  }
  async reserveAiBudget(tokens: number, limits: BudgetLimits) {
    const now = Date.now();
    const result = await this.execute({ sql: RESERVE_SQL, args: reservationArgs(randomBytes(16).toString('hex'), now, tokens, limits) });
    if (result.rows.length) return { allowed: true, retryAfterSeconds: 0 };
    const usage = (await this.execute({ sql: USAGE_SQL, args: [now - 60_000, now - 60_000, now - 60_000, now - 86_400_000] })).rows[0]!;
    return { allowed: false, retryAfterSeconds: retrySeconds(usage, tokens, limits, now) };
  }
  async pauseAiBudget(untilMs: number) {
    await this.execute({ sql: 'INSERT INTO ai_cooldown VALUES (1, ?) ON CONFLICT(id) DO UPDATE SET until_ms = MAX(until_ms, excluded.until_ms)', args: [untilMs] });
  }

  private async checkBytes(tx: Transaction, owner: string, previous: string | undefined, next: string) {
    const row = (await tx.execute({ sql: `SELECT COALESCE(SUM(length(CAST(payload AS BLOB))), 0) AS bytes FROM (
      SELECT payload FROM profiles WHERE owner = ? UNION ALL SELECT payload FROM drafts WHERE owner = ?
    )`, args: [owner, owner] })).rows[0]!;
    if (Number(row.bytes) - Buffer.byteLength(previous ?? '') + Buffer.byteLength(next) > this.maxBytes) {
      throw new ApiError(413, 'WORKSPACE_STORAGE_LIMIT', 'This workspace has reached its storage limit. Delete saved drafts or shorten your profile before saving more data.');
    }
  }

  async createSession() {
    const token = randomBytes(32).toString('hex');
    const expiresAt = Date.now() + 7 * 24 * 60 * 60 * 1000;
    await this.execute({ sql: 'INSERT INTO sessions VALUES (?, ?)', args: [hash(token), expiresAt] });
    return { token, expiresAt: new Date(expiresAt).toISOString() };
  }
  async sessionDetails(token: string) {
    const owner = hash(token);
    const row = (await this.execute({ sql: 'SELECT expires_at FROM sessions WHERE token_hash = ?', args: [owner] })).rows[0];
    if (!row) return undefined;
    if (Number(row.expires_at) <= Date.now()) { await this.deleteSession(owner); return undefined; }
    return { expiresAt: new Date(Number(row.expires_at)).toISOString() };
  }
  async authenticate(token: string) { return await this.sessionDetails(token) ? hash(token) : null; }
  async deleteSession(owner: string) {
    try {
      await this.client.batch([
        { sql: 'DELETE FROM drafts WHERE owner = ?', args: [owner] },
        { sql: 'DELETE FROM profiles WHERE owner = ?', args: [owner] },
        { sql: 'DELETE FROM sessions WHERE token_hash = ?', args: [owner] },
      ], 'write');
    } catch { throw unavailable(); }
  }
  async getProfile(owner: string): Promise<Profile | undefined> {
    const row = (await this.execute({ sql: 'SELECT payload FROM profiles WHERE owner = ?', args: [owner] })).rows[0];
    return row ? JSON.parse(String(row.payload)) as Profile : undefined;
  }
  async saveProfile(owner: string, profile: Profile) {
    await this.write(owner, async tx => {
      const payload = JSON.stringify(profile);
      const old = (await tx.execute({ sql: 'SELECT payload FROM profiles WHERE owner = ?', args: [owner] })).rows[0];
      await this.checkBytes(tx, owner, old ? String(old.payload) : undefined, payload);
      await tx.execute({ sql: 'INSERT INTO profiles VALUES (?, ?) ON CONFLICT(owner) DO UPDATE SET payload = excluded.payload', args: [owner, payload] });
    });
  }
  async assertCanCreateDraft(owner: string) {
    const row = (await this.execute({ sql: 'SELECT COUNT(*) AS n FROM drafts WHERE owner = ?', args: [owner] })).rows[0]!;
    if (Number(row.n) >= this.maxDrafts) throw new ApiError(409, 'WORKSPACE_DRAFT_LIMIT', `This workspace has reached its ${this.maxDrafts}-draft limit. Delete a saved draft before creating another.`);
  }
  async saveDraft(owner: string, draft: Draft) {
    await this.write(owner, async tx => {
      const old = (await tx.execute({ sql: 'SELECT owner, payload FROM drafts WHERE id = ?', args: [draft.id] })).rows[0];
      if (old && old.owner !== owner) throw new ApiError(404, 'DRAFT_NOT_FOUND', 'Draft not found.');
      if (!old) {
        const row = (await tx.execute({ sql: 'SELECT COUNT(*) AS n FROM drafts WHERE owner = ?', args: [owner] })).rows[0]!;
        if (Number(row.n) >= this.maxDrafts) throw new ApiError(409, 'WORKSPACE_DRAFT_LIMIT', `This workspace has reached its ${this.maxDrafts}-draft limit. Delete a saved draft before creating another.`);
      }
      const payload = JSON.stringify(draft);
      await this.checkBytes(tx, owner, old ? String(old.payload) : undefined, payload);
      await tx.execute({ sql: 'INSERT INTO drafts VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET payload = excluded.payload WHERE drafts.owner = excluded.owner', args: [draft.id, owner, payload] });
    });
  }
  async getDraft(owner: string, id: string) {
    const row = (await this.execute({ sql: 'SELECT payload FROM drafts WHERE owner = ? AND id = ?', args: [owner, id] })).rows[0];
    return row ? readDraft(String(row.payload)) : undefined;
  }
  async listDrafts(owner: string, limit: number, offset: number) {
    const result = await this.execute({ sql: 'SELECT payload FROM drafts WHERE owner = ? ORDER BY rowid DESC LIMIT ? OFFSET ?', args: [owner, limit, offset] });
    return result.rows.map(row => readDraft(String(row.payload)));
  }
  async deleteDraft(owner: string, id: string) {
    return (await this.execute({ sql: 'DELETE FROM drafts WHERE owner = ? AND id = ?', args: [owner, id] })).rowsAffected > 0;
  }
  async close() {
    clearInterval(this.cleanupTimer);
    await this.cleanup;
    this.client.close();
  }
}
