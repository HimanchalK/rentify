// Loads db/seed.sql (demo data). WARNING: seed.sql empties all tables first.
// Run with: pnpm seed
import { copyFile, mkdir, readFile, readdir } from "node:fs/promises";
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
} catch (err) {
  await client.query("ROLLBACK");
  throw err;
} finally {
  await client.end();
}

// The seeded ID requests point at sample-id.png. storage/ is git-ignored, so the
// placeholder image is kept in db/seed-files/ and copied into place here.
const verificationDir = path.join(process.cwd(), "storage", "verification");
await mkdir(verificationDir, { recursive: true });
await copyFile(
  path.join(process.cwd(), "db", "seed-files", "sample-id.png"),
  path.join(verificationDir, "sample-id.png")
);

// Same for the seeded item photos (db/seed-files/items/seed-*.jpg -> storage/items/).
const seedItemsDir = path.join(process.cwd(), "db", "seed-files", "items");
const itemsDir = path.join(process.cwd(), "storage", "items");
await mkdir(itemsDir, { recursive: true });
for (const file of await readdir(seedItemsDir)) {
  if (file.endsWith(".jpg")) await copyFile(path.join(seedItemsDir, file), path.join(itemsDir, file));
}

console.log("Seed data loaded. Demo password for every account: demo1234");
console.log("Admin login: admin@rentify.test");
