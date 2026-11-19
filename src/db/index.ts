import "server-only";
import { Pool, type QueryResultRow } from "pg";

// Reuse one pool across hot reloads in development
const globalForPg = globalThis as unknown as { pgPool?: Pool };

export const pool =
  globalForPg.pgPool ?? new Pool({ connectionString: process.env.DATABASE_URL });

if (process.env.NODE_ENV !== "production") globalForPg.pgPool = pool;

// Anything that can run a parameterized query: the pool (normal use) or one transaction.
// Query functions that must work inside a transaction take an optional Db argument.
export type Db = {
  query<T extends QueryResultRow = QueryResultRow>(text: string, params?: unknown[]): Promise<T[]>;
};

export const db: Db = {
  async query(text, params = []) {
    const result = await pool.query(text, params);
    return result.rows;
  },
};

// Run one parameterized statement and return the rows
export function query<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params: unknown[] = []
): Promise<T[]> {
  return db.query<T>(text, params);
}

// Run several statements as one all-or-nothing unit.
// Inside fn, use `tx` (not the pool) so every statement joins the same transaction.
export async function withTransaction<T>(fn: (tx: Db) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  const tx: Db = {
    async query(text, params = []) {
      const result = await client.query(text, params);
      return result.rows;
    },
  };
  try {
    await client.query("BEGIN");
    const result = await fn(tx);
    await client.query("COMMIT");
    return result;
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}
