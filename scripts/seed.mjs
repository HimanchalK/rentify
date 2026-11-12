// Loads db/seed.sql (demo data). WARNING: seed.sql empties all tables first.
// Run with: pnpm seed
import { readFile } from "node:fs/promises";
import path from "node:path";
import pg from "pg";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set. Check .env.local");

const sql = await readFile(path.join(process.cwd(), "db", "seed.sql"), "utf8");
const client = new pg.Client({ connectionString: url });
await client.connect();

try {
  await client.query("BEGIN");
  await client.query(sql);
  await client.query("COMMIT");
  console.log("Seed data loaded. Demo password for every account: demo1234");
  console.log("Admin login: admin@rentify.test");
} catch (err) {
  await client.query("ROLLBACK");
  throw err;
} finally {
  await client.end();
}