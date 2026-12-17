import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import type { Client, InStatement, ResultSet, Transaction } from '@libsql/client';

/** Test adapter: real SQLite SQL/transactions, async libSQL-shaped methods; no network. */
export function sqliteTestClient(path = ':memory:'): Client {
  const db = new DatabaseSync(path);
  let closed = false;
  const execute = async (input: InStatement): Promise<ResultSet> => {
    const sql = typeof input === 'string' ? input : input.sql;
    const args = (typeof input === 'string' ? [] : input.args ?? []) as SQLInputValue[];
    const statement = db.prepare(sql);
    const columns = statement.columns();
    if (columns.length) return { rows: statement.all(...args), columns: columns.map(column => column.name), columnTypes: [], rowsAffected: 0 } as unknown as ResultSet;
    const result = statement.run(...args);
    return { rows: [], columns: [], columnTypes: [], rowsAffected: Number(result.changes), lastInsertRowid: BigInt(result.lastInsertRowid) } as unknown as ResultSet;
  };
  const transaction = async (): Promise<Transaction> => {
    db.exec('BEGIN IMMEDIATE');
    let done = false;
    return {
      execute,
      batch: async (statements: InStatement[]) => { const results = []; for (const statement of statements) results.push(await execute(statement)); return results; },
      commit: async () => { db.exec('COMMIT'); done = true; },
      rollback: async () => { if (!done) db.exec('ROLLBACK'); done = true; },
      close: () => { if (!done) db.exec('ROLLBACK'); done = true; },
      get closed() { return done; },
    } as Transaction;
  };
  return {
    execute, transaction,
    batch: async (statements: InStatement[]) => {
      const tx = await transaction();
      try { const results = await tx.batch(statements); await tx.commit(); return results; }
      finally { tx.close(); }
    },
    close: () => { if (!closed) db.close(); closed = true; },
    get closed() { return closed; },
  } as unknown as Client;
}
