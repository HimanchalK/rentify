# Rentify

Rent items you need, lend items you don't. A college DBMS project: users list idle items,
others request them for a date range, owners approve, hand over and settle the security
deposit on return, and both sides review each other.

**Stack:** Next.js 16 (App Router) · TypeScript · PostgreSQL with raw SQL via `pg` (no ORM) ·
Tailwind + shadcn/ui · Zod · bcryptjs · Vitest.

The spec is in [`docs/requirements.md`](docs/requirements.md), the architecture in
[`docs/notes.md`](docs/notes.md), and progress in [`docs/tracker.md`](docs/tracker.md).

## Requirements

| Tool | Version | Notes |
|---|---|---|
| [Node.js](https://nodejs.org/) | 20.9 or newer (LTS recommended) | Needed by Next.js 16. The scripts use `node --env-file`, which needs 20.6+. |
| [pnpm](https://pnpm.io/) | 12 | The project's package manager. Do not use `npm install`. |
| [PostgreSQL](https://www.postgresql.org/download/) | 13 or newer (tested on 18) | Must include the contrib extensions: `btree_gist` is used for the double-booking constraint. |
| Git | any | To clone the project. |

Works on **Windows, macOS and Linux**. All `pnpm` commands below are the same on every
system; only installing the tools and opening `psql` differ.

### Installing the tools

**Windows**

1. Install Node.js LTS from [nodejs.org](https://nodejs.org/) (the `.msi` installer).
2. Install pnpm, in PowerShell: `npm install -g pnpm`
3. Install PostgreSQL with the EDB installer from
   [postgresql.org/download/windows](https://www.postgresql.org/download/windows/).
   - Keep all components ticked. The contrib extensions (including `btree_gist`) come with it.
   - Remember the password you set for the `postgres` superuser.
   - Keep the default port **5432**.
4. Make `psql` usable: either use **SQL Shell (psql)** from the Start menu, or add
   `C:\Program Files\PostgreSQL\<version>\bin` to your `PATH` and reopen the terminal.

**macOS** (with [Homebrew](https://brew.sh/))

```bash
brew install node pnpm postgresql@18
brew services start postgresql@18
```

**Linux** (Debian/Ubuntu)

```bash
sudo apt install postgresql postgresql-contrib   # contrib provides btree_gist
npm install -g pnpm                              # after installing Node.js 20.9+
```

Check everything is in place (any terminal):

```bash
node -v      # v20.9.0 or higher
pnpm -v      # 12.x
psql --version
```

## Setup

### 1. Get the code and install packages

```bash
git clone https://github.com/HimanchalK/rentify.git
cd rentify
pnpm install
```

### 2. Create the database user and the two databases

The app uses `rentify`; the tests use a separate `rentify_test`, which they empty on every run.

Open `psql` as the PostgreSQL superuser:

| System | Command |
|---|---|
| Windows | `psql -U postgres` (enter the password from the installer), or open **SQL Shell (psql)** and press Enter for each default |
| macOS (Homebrew) | `psql postgres` |
| Linux | `sudo -u postgres psql` |

Then paste these three lines (pick your own password), and leave with `\q`:

```sql
CREATE USER rentify WITH PASSWORD 'choose-a-password';
CREATE DATABASE rentify OWNER rentify;
CREATE DATABASE rentify_test OWNER rentify;
```

### 3. Create `.env.local`

Copy `.env.example` to a file named exactly `.env.local` in the project root (next to
`package.json`), and change the password in both lines:

```
DATABASE_URL=postgres://rentify:choose-a-password@localhost:5432/rentify
TEST_DATABASE_URL=postgres://rentify:choose-a-password@localhost:5432/rentify_test
```

- Use the password from step 2. If it contains `@`, `:`, `/` or `#`, pick a simpler one
  (those characters break the URL).
- **Windows:** Notepad may save it as `.env.local.txt`. In the Save dialog choose
  *Save as type: All files*, or create it from PowerShell with `New-Item .env.local`
  and then edit it. Turn on *View → File name extensions* in Explorer to check.
- The file is git-ignored. Never commit it.

### 4. Create the tables, in both databases

```bash
pnpm migrate
pnpm migrate:test
```

### 5. Load the demo data

```bash
pnpm seed
```

This **empties every table first**, then loads users, items, bookings in every status,
deposits and reviews. It also copies the demo photos from `db/seed-files/` into `storage/`.
Run it again any time to get back to a clean demo.

### 6. Start the app

```bash
pnpm dev
```

Open http://localhost:3000.

### 7. (Optional) Check everything works

```bash
pnpm test        # 198 tests against rentify_test
pnpm typecheck
```

## Demo accounts

Every account's password is `demo1234`.

| Email | Role |
|---|---|
| `admin@rentify.test` | Admin (reviews ID verifications, sees the overview) |
| `aarav@rentify.test`, `sita@rentify.test`, `bikash@rentify.test` | Verified users (can list and book) |
| `nisha@rentify.test` | Unverified user (has a pending verification) |

A short demo: register a new account, submit an ID at *Verify account*, approve it as the
admin, log back in as that user and list an item with a photo, request it from another account, then approve, hand
over and settle the return from the owner's *Dashboard*, and finally review each other on
the booking's *Details* page.

## Commands

| Command | What it does |
|---|---|
| `pnpm dev` | Development server on http://localhost:3000 |
| `pnpm build` then `pnpm start` | Production build and server |
| `pnpm test` | Vitest, against `rentify_test` (emptied before each test file) |
| `pnpm typecheck` | Generates Next.js route types, then checks TypeScript (`next typegen && tsc --noEmit`) |
| `pnpm lint` | ESLint |
| `pnpm migrate` / `pnpm migrate:test` | Apply new files in `db/migrations/` (safe to re-run) |
| `pnpm seed` | Reload the demo data (deletes all current data) |

## Where things are

| Path | What |
|---|---|
| `db/migrations/` | Schema: tables, constraints, the exclusion constraint, views |
| `db/seed.sql`, `db/seed-files/` | Demo data, and the demo photos it uses (credits in `db/seed-files/items/CREDITS.md`) |
| `src/db/queries/` | Every SQL statement (and the only place SQL is written) |
| `src/services/` | Multi-table flows in one transaction: approving, cancelling and settling a booking, approving an ID, saving an item with its photos |
| `src/app/` | Pages, and Server Actions in `actions.ts` next to them |
| `storage/` | Uploaded files (git-ignored, created on first upload or seed) |
| `tests/` | Vitest tests for constraints, queries, transactions and validation |

## Troubleshooting

| Problem | Fix |
|---|---|
| `DATABASE_URL is not set` or `TEST_DATABASE_URL is missing` | `.env.local` is missing, misnamed (`.env.local.txt` on Windows) or not in the project root. See step 3. |
| `password authentication failed for user "rentify"` | The password in `.env.local` does not match the one from step 2. |
| `ECONNREFUSED 127.0.0.1:5432` | PostgreSQL is not running. Windows: start the `postgresql-x64-<version>` service in *Services*. macOS: `brew services start postgresql@18`. Linux: `sudo systemctl start postgresql`. |
| `extension "btree_gist" is not available` | The contrib extensions are missing. Linux: `sudo apt install postgresql-contrib`. Windows/macOS installers include them; reinstall with all components. |
| `permission denied to create extension` | Make `rentify` own both databases (step 2), or run `CREATE EXTENSION btree_gist;` in each database as the `postgres` user once. |
| `'psql' is not recognized` (Windows) | Use *SQL Shell (psql)* from the Start menu, or add PostgreSQL's `bin` folder to `PATH`. |
| `'pnpm' is not recognized` | Run `npm install -g pnpm` and open a new terminal. |
| Port 3000 already in use, or the app behaves impossibly after a rebuild | An old server still holds the port. Linux/macOS: `lsof -i :3000`, then `kill <pid>`. Windows: `netstat -ano \| findstr :3000`, then `taskkill /PID <pid> /F`. |
| Item photos are missing after cloning | Run `pnpm seed`. It copies the demo photos into `storage/`. |

## Credits

Demo item photos are from Wikimedia Commons under their own licences; see
[`db/seed-files/items/CREDITS.md`](db/seed-files/items/CREDITS.md).
