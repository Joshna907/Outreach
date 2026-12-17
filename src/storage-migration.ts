import { DatabaseSync } from 'node:sqlite';
import type { Client, InStatement } from '@libsql/client';

/** One-time import of active legacy workspaces into an EMPTY hosted database. */
export async function migrateSqlite(source: string, destination: Client) {
  const db = new DatabaseSync(source, { readOnly: true });
  try {
    db.exec('BEGIN');
    const cutoff = Date.now();
    const sessions = db.prepare('SELECT token_hash, expires_at FROM sessions WHERE expires_at > ? ORDER BY rowid').all(cutoff);
    const profiles = db.prepare('SELECT owner, payload FROM profiles WHERE owner IN (SELECT token_hash FROM sessions WHERE expires_at > ?)').all(cutoff);
    const drafts = db.prepare('SELECT id, owner, payload FROM drafts WHERE owner IN (SELECT token_hash FROM sessions WHERE expires_at > ?) ORDER BY rowid').all(cutoff);
    // One transaction: failure leaves the destination empty and safe to retry.
    const tx = await destination.transaction('write');
    try {
      for (const table of ['sessions', 'profiles', 'drafts']) {
        const result = await tx.execute(`SELECT COUNT(*) AS n FROM ${table}`);
        if (Number(result.rows[0]!.n) !== 0) throw new Error('Migration requires an empty destination. Existing hosted data was not changed.');
      }
      const statements: InStatement[] = [
        ...sessions.map(row => ({ sql: 'INSERT INTO sessions (token_hash, expires_at) VALUES (?, ?)', args: [String(row.token_hash), Number(row.expires_at)] })),
        ...profiles.map(row => ({ sql: 'INSERT INTO profiles (owner, payload) VALUES (?, ?)', args: [String(row.owner), String(row.payload)] })),
        ...drafts.map(row => ({ sql: 'INSERT INTO drafts (id, owner, payload) VALUES (?, ?, ?)', args: [String(row.id), String(row.owner), String(row.payload)] })),
      ];
      // This is a small-demo importer. Refuse an oversized batch before writing;
      // a larger production migration needs an offline, staged import process.
      if (Buffer.byteLength(JSON.stringify(statements)) > 3 * 1024 * 1024) throw new Error('Legacy data exceeds the 3 MiB demo import limit. Use an offline database migration instead. No rows were imported.');
      if (statements.length) await tx.batch(statements);
      await tx.commit();
      return { sessions: sessions.length, profiles: profiles.length, drafts: drafts.length };
    } finally { if (!tx.closed) await tx.rollback(); tx.close(); }
  } finally { db.close(); }
}
