export type BudgetLimits = { rpm: number; rpd: number; tpm: number; tpd: number };
export type BudgetDecision = { allowed: boolean; retryAfterSeconds: number };
export const BUDGET_SCHEMA = [
  'CREATE TABLE IF NOT EXISTS ai_usage (id TEXT PRIMARY KEY, at INTEGER NOT NULL, tokens INTEGER NOT NULL)',
  'CREATE INDEX IF NOT EXISTS ai_usage_at ON ai_usage(at)',
  'CREATE TABLE IF NOT EXISTS ai_cooldown (id INTEGER PRIMARY KEY, until_ms INTEGER NOT NULL)',
];
// One SQLite statement is atomic across application instances sharing the database.
export const RESERVE_SQL = `INSERT INTO ai_usage (id, at, tokens) SELECT ?, ?, ? WHERE
  COALESCE((SELECT until_ms FROM ai_cooldown WHERE id = 1), 0) <= ? AND
  (SELECT COUNT(*) FROM ai_usage WHERE at > ?) < ? AND
  (SELECT COUNT(*) FROM ai_usage WHERE at > ?) < ? AND
  (SELECT COALESCE(SUM(tokens),0) FROM ai_usage WHERE at > ?) + ? <= ? AND
  (SELECT COALESCE(SUM(tokens),0) FROM ai_usage WHERE at > ?) + ? <= ? RETURNING id`;
export function reservationArgs(id: string, now: number, tokens: number, limits: BudgetLimits) {
  if (!Number.isSafeInteger(tokens) || tokens < 1 || Object.values(limits).some(value => !Number.isSafeInteger(value) || value < 1)) throw new Error('AI budgets must be positive integers.');
  return [id, now, tokens, now, now - 60_000, limits.rpm, now - 86_400_000, limits.rpd, now - 60_000, tokens, limits.tpm, now - 86_400_000, tokens, limits.tpd];
}
export const USAGE_SQL = `SELECT COUNT(CASE WHEN at > ? THEN 1 END) AS minute_requests,
 COALESCE(SUM(CASE WHEN at > ? THEN tokens ELSE 0 END),0) AS minute_tokens,
 COUNT(*) AS day_requests, COALESCE(SUM(tokens),0) AS day_tokens,
 MIN(at) AS oldest, MIN(CASE WHEN at > ? THEN at END) AS minute_oldest,
 COALESCE((SELECT until_ms FROM ai_cooldown WHERE id = 1),0) AS cooldown
 FROM ai_usage WHERE at > ?`;
export function retrySeconds(row: Record<string, unknown>, tokens: number, limits: BudgetLimits, now: number) {
  const day = Number(row.day_requests) >= limits.rpd || Number(row.day_tokens) + tokens > limits.tpd;
  const reset = day ? Number(row.oldest ?? now) + 86_400_000 : Number(row.minute_oldest ?? now) + 60_000;
  return Math.max(1, Math.ceil((Math.max(reset, Number(row.cooldown)) - now) / 1000));
}
export interface BudgetLedger {
  reserveAiBudget(tokens: number, limits: BudgetLimits): BudgetDecision | Promise<BudgetDecision>;
  pauseAiBudget(untilMs: number): void | Promise<void>;
}
