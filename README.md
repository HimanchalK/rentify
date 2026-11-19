# Rentify

Rent items you need, lend items you don't. A college DBMS project: users list idle items,
others request them for a date range, owners approve, hand over and settle the security
deposit on return, and both sides review each other.

**Stack:** Next.js 16 (App Router) · TypeScript · PostgreSQL with raw SQL via `pg` (no ORM) ·
Tailwind + shadcn/ui · Zod · bcryptjs · Vitest.

The spec is in [`docs/requirements.md`](docs/requirements.md), the architecture in
[`docs/notes.md`](docs/notes.md), and progress in [`docs/tracker.md`](docs/tracker.md).

## Requirements

- Node.js 20.9 or newer, and pnpm
- PostgreSQL 13 or newer, with the contrib extensions (`btree_gist` is used for the
  double-booking constraint). On Debian/Ubuntu: `sudo apt install postgresql postgresql-contrib`

## Setup

1. **Install packages**

   ```bash
   pnpm install
   ```

2. **Create the database user and the two databases** (the app's and the tests')

   ```bash
   sudo -u postgres psql -c "CREATE USER rentify WITH PASSWORD 'choose-a-password';"
   sudo -u postgres psql -c "CREATE DATABASE rentify OWNER rentify;"
   sudo -u postgres psql -c "CREATE DATABASE rentify_test OWNER rentify;"
   ```

3. **Create `.env.local`** in the project root (it is git-ignored, never commit it):

   ```
   DATABASE_URL=postgres://rentify:choose-a-password@localhost:5432/rentify
   TEST_DATABASE_URL=postgres://rentify:choose-a-password@localhost:5432/rentify_test
   ```

4. **Create the tables**, in both databases

   ```bash
   pnpm migrate
   pnpm migrate:test
   ```

5. **Load the demo data** (this empties every table first)

   ```bash
   pnpm seed
   ```

6. **Start the app** and open http://localhost:3000

   ```bash
   pnpm dev
   ```

## Demo accounts

Every account's password is `demo1234`.

| Email | Role |
|---|---|
| `admin@rentify.test` | Admin (reviews ID verifications) |
| `aarav@rentify.test`, `sita@rentify.test`, `bikash@rentify.test` | Verified users (can list and book) |
| `nisha@rentify.test` | Unverified user (has a pending verification) |

## Commands

| Command | What it does |
|---|---|
| `pnpm dev` | Development server |
| `pnpm test` | Vitest, against `rentify_test` (emptied before each test file) |
| `pnpm typecheck` | TypeScript check (`tsc --noEmit`) |
| `pnpm lint` | ESLint |
| `pnpm migrate` / `pnpm migrate:test` | Apply new files in `db/migrations/` |
| `pnpm seed` | Reload the demo data |

## Where things are

| Path | What |
|---|---|
| `db/migrations/` | Schema: tables, constraints, the exclusion constraint, views |
| `src/db/queries/` | Every SQL statement (and the only place SQL is written) |
| `src/services/` | Multi-table flows in one transaction: approving a booking, settling a return |
| `src/app/` | Pages, and Server Actions in `actions.ts` next to them |
| `storage/` | Uploaded files (git-ignored, created on first upload) |
| `tests/` | Vitest tests for constraints, queries, transactions and validation |

## Troubleshooting

- **The app behaves impossibly after a rebuild:** an old `next start` may still hold
  port 3000. Stop it (`lsof -i :3000`) before changing code.
- **`pnpm test` says `TEST_DATABASE_URL is missing`:** add it to `.env.local` (step 3).
- **Migration fails on `btree_gist`:** install the PostgreSQL contrib package.
