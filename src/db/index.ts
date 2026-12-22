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

// A Db that sends its queries through the given connection and returns the rows.
const runOn = (connection: Pick<Pool, "query">): Db => ({
  async query(text, params = []) {
    return (await connection.query(text, params)).rows;
  },
});

export const db = runOn(pool);

// Run one parameterized statement and return the rows
export const query = db.query;

// Run several statements as one all-or-nothing unit.
// Inside fn, use `tx` (not the pool) so every statement joins the same transaction.
export async function withTransaction<T>(fn: (tx: Db) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await fn(runOn(client));
    await client.query("COMMIT");
    return result;
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}
