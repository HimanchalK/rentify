# Rentify: the full details

**Start with [`read.md`](read.md), the short version with the viva questions.** Come here when you
want the whole story of one topic: every column, every query, every problem we hit.

Internal guide for Himanchal, Pariskrit and Sonam. It explains the whole project in plain
English, with the exact technical details next to it. Every claim here was checked against
the code on 23 Dec 2026, after project review 1. File paths are given so you can open the code if
the examiner asks "show me".

How to read it:
- **Non-coders:** read sections 1, 2, 3, 6, 8, 9, 10, 11, 14, 15, 16 and the glossary first.
  Skim the SQL, but read the plain-English line under each query.
- Each big section starts with an **In short** note. If that is clear, you can skim the rest.
- **Everyone:** the database section (6) and the transactions section (8) are what a DBMS
  examiner cares about most.
- Words in **bold** the first time are explained right there, and again in the glossary (section 18).

---

## Table of contents

1. TL;DR and how to run it
2. The idea and the user journeys
3. The professor's rules and how we meet each one
4. Tech stack
5. Folder structure
6. Database deep dive
7. Queries explained
8. Transactions and concurrency
9. Authentication (login, passwords, sessions)
10. Authorization and roles
11. Security
12. Feature by feature: UI → action → query → database
13. Testing
14. How we built it with AI
15. Problems we hit and how we fixed them
16. Limitations and future work (including known bugs)
17. Who did what
18. Glossary
19. Viva questions, with the technical names

---

## 1. TL;DR and how to run it

**Rentify** is a web app where people rent out things they are not using (a drill, a camera,
a tent) to other people for a few days. An owner lists an item, a renter asks for some dates,
the owner approves, hands it over, takes it back, and decides how much of the **security
deposit** (money held in case of damage) to give back. Then both sides rate each other.
Deposits are only *simulated* in the database: no real money moves.

It is a DBMS project, so the interesting part is the **PostgreSQL** database: 10 tables,
foreign keys with deliberate delete rules, CHECK and UNIQUE constraints, an **exclusion
constraint** that makes double booking impossible (and a second one against duplicate requests), 2 views, and transactions for every
multi-table change. All SQL is hand-written; there is **no ORM**.

### Running it locally

You need Node.js 20.9+, pnpm 12, PostgreSQL 13+ (tested on 18) with the "contrib"
extensions (we need `btree_gist`). Full steps, including Windows, are in `README.md`.

```bash
pnpm install                       # 1. install packages

# 2. in psql as the postgres superuser:
#    CREATE USER rentify WITH PASSWORD 'choose-a-password';
#    CREATE DATABASE rentify OWNER rentify;
#    CREATE DATABASE rentify_test OWNER rentify;

# 3. copy .env.example to .env.local and set your password:
#    DATABASE_URL=postgres://rentify:choose-a-password@localhost:5432/rentify
#    TEST_DATABASE_URL=postgres://rentify:choose-a-password@localhost:5432/rentify_test

pnpm migrate                       # 4. create tables in rentify
pnpm migrate:test                  #    ...and in rentify_test
pnpm seed                          # 5. load demo data (EMPTIES all tables first)
pnpm dev                           # 6. open http://localhost:3000
pnpm test                          # 7. 218 tests against rentify_test
pnpm typecheck                     #    TypeScript check
```

Demo accounts (password `demo1234` for all, from `db/seed.sql`):

| Email | What it is |
|---|---|
| `admin@rentify.test` | Admin |
| `aarav@rentify.test`, `sita@rentify.test`, `bikash@rentify.test` | Verified users |
| `nisha@rentify.test` | Unverified user with a pending ID request |

---

## 2. The idea and the user journeys

**Problem:** lots of people own things they use twice a year (a projector, a tent, a pressure
washer). Others need those things for a weekend and do not want to buy them. Rentify
connects the two, and keeps a record of who has what, for which dates, and what happened to
the deposit.

**Who uses it:**
- **Visitor**: not logged in. Can browse and search items and open item pages.
- **User**: has an account. The same person can be an **owner** (lists items) and a
  **renter** (books items). Owner and renter are roles *inside one booking*, not account types.
- **Verified user**: a user whose ID document was approved by the admin. Only verified users
  can list items or request bookings (business rule BR-1).
- **Admin**: reviews ID documents and sees site-wide numbers. Created only by the seed data,
  never through sign-up.

### The journeys, as short stories

**1. Getting verified.** Sonam signs up at `/register`. Sonam is logged in straight away but is
*not verified*, so the navbar shows "Verify account". On `/profile/verify` Sonam picks a
document type (citizenship, passport, driving license, national ID) and uploads a JPG or PNG
photo of it. A `verification_requests` row is created with status `pending`. The admin opens
`/admin/verifications`, looks at the photo and clicks **Approve**. In one transaction the
request becomes `approved` and Sonam's `users.is_verified` becomes `true`. (If the admin
rejects, they must write a reason, and Sonam can submit again.)

**2. Listing an item.** Now verified, Sonam goes to `/items/new` and lists a "Portable
Projector": category, price per day, security deposit, condition, city and up to 4 photos.
The item is created with `owner_id` = Sonam and `is_active = true`, so it shows up on `/items`.

**3. Requesting a booking.** Pariskrit (also verified) finds the projector with the search
filters and opens it. Pariskrit picks 1 Dec to 3 Dec. The app checks the dates, checks that Pariskrit is
not the owner, checks that nobody already has those dates approved, and works out the price:
3 days (both dates count) × price per day. A booking row is created with status `pending`
and that `total_price` frozen in, together with the item's deposit at that moment.

**4. Approving.** Sonam sees the request on `/dashboard` and clicks **Approve**. In one
transaction: the booking becomes `approved`, a deposit row is created as `held` with the
amount stored on the booking, and any *other* pending requests for overlapping dates on
the same item are automatically `rejected`. If somebody else's booking for those dates was
already approved, the database refuses and Sonam sees "dates already taken".

**5. Hand-over.** On the day, Sonam gives Pariskrit the projector and clicks **Hand over**.
The booking becomes `active` and `handed_over_at` is stamped. If the end date passes and it
is still `active`, both dashboards show it as **overdue** (worked out on the fly, never stored).

**6. Return and deposit settlement.** Pariskrit brings it back with a scratched lens. Sonam
clicks **Settle**, writes a condition note, refunds only part of the deposit, and gives a
reason. In one transaction: the booking becomes `completed` with `returned_at` and
`return_note`, and the deposit becomes `partially_refunded` with the amount and reason. A
full refund gives `refunded`, zero gives `forfeited`. If the refund is invalid (more than the
deposit, or money kept with no reason) the database refuses and *nothing* changes.

**7. Reviews.** On the booking page (`/bookings/[id]`) both of them can now leave one review
of the other, 1 to 5 stars plus an optional comment. The item page shows the item's average
rating (what renters said about the owner on that item) and the owner's overall rating.

**Other branches:** the owner can **reject** a pending request. The renter can **cancel**
while it is pending or approved, and the owner can cancel an approved one. Cancelling an
approved booking refunds the deposit in full. An owner can **deactivate** a listing (hidden
from browsing), and can **delete** it only if it never had any bookings.

---

## 3. The professor's rules and how we meet each one

| Rule / hint | How Rentify meets it | Where |
|---|---|---|
| Must use an **RDBMS** (relational database) | PostgreSQL, 10 tables, foreign keys, constraints, views, transactions | `db/migrations/001_init.sql` |
| **No ORM** | Every query is a raw SQL string run with the `pg` driver. No Prisma, Drizzle, Knex. | `src/db/queries/*.ts`, `src/db/index.ts` |
| **Authentication** | Register, login, logout; sessions stored in the `sessions` table; httpOnly cookie | `src/lib/auth/`, `src/app/(auth)/` |
| **Password hashing** | bcrypt (`bcryptjs`), cost 10, random salt per password | `src/lib/auth/password.ts` |
| **SQL injection protection** | Every value is a `$1, $2` placeholder; the search query's *shape* is built only from fixed strings | all of `src/db/queries/`, especially `searchItems` in `items.ts` |
| Hint: **user flow** | One complete flow: register → verify → list → request → approve → hand over → return → settle → review (section 2) | dashboards, booking pages |
| Hint: **security** | hashing, hashed session tokens, guards in every action, ownership in SQL WHERE clauses, Zod validation, safe uploads, generic login errors | sections 9–11 |
| Hint: **ratings** | `reviews` table, `item_ratings` view, owner rating | `src/db/queries/reviews.ts` |
| Hint: **verification** | ID upload, admin approve/reject in a transaction, `requireVerified()` gate | `src/services/verification-service.ts` |
| AI allowed, but every member must understand everything | Spec-driven, phase-by-phase work, tests, this guide | section 14 |

---

## 4. Tech stack

Versions are from `package.json`.

| Tool | Version | What it is (plain English) | Why we picked it |
|---|---|---|---|
| **Next.js** | 16.5.3 | A framework for building websites with React. Runs both the pages and the server code. | One codebase for frontend and backend, which suits a one-developer team. App Router + **Server Actions** mean no separate REST API to write. |
| **React** | 19.3.0 | The library that draws the user interface from components. | Comes with Next.js. |
| **TypeScript** | ^5 | JavaScript with types: the editor catches mistakes like passing a number where text is expected. | Fewer runtime bugs, clearer code. |
| **PostgreSQL** | 13+ (we use 18) | The relational database. | Has `daterange`, exclusion constraints and `btree_gist`, which let the *database itself* prevent double booking. MySQL has no exclusion constraints. |
| **pg** (node-postgres) | ^8.23.1 | The low-level driver that sends SQL to PostgreSQL. | It is *not* an ORM: we write the SQL; it just sends it with parameters. |
| **Tailwind CSS** | ^4 | Styling with small utility classes (`px-4`, `text-sm`) written in the HTML. | Fast to style; design tokens in one file (`globals.css`). |
| **shadcn/ui** (on **Base UI**) | shadcn ^4.23.0, @base-ui/react ^1.9.0 | Ready-made, copy-into-your-project UI components (button, input, card). The `base-maia` style uses Base UI underneath. | Good-looking accessible components that we own and can edit (`src/components/ui/`). |
| **Zod** | ^4.6.7 | A library that checks that form input has the right shape ("email looks like an email", "price > 0"). | One schema per form, readable error messages. |
| **bcryptjs** | ^3.0.3 | Password hashing in pure JavaScript. | Same bcrypt algorithm, but no native C++ build step, so `pnpm install` works on Windows. |
| **Vitest** | ^5.0.5 | Test runner. | Fast, TypeScript works out of the box. |
| **pnpm** | 12.16.1 | Package manager (installs libraries). | Fast, strict about dependencies. |
| **Sonner** | 2.0.8 | Small pop-up messages ("toasts"). | Handles stacking, timing, pausing on hover and screen readers for us. |
| `server-only` | ^0.0.1 | A marker package: the build fails if a file importing it ends up in browser code. | Keeps database and auth code off the client. |

---

## 5. Folder structure

```
rentify/
├── AGENTS.md              # rules for AI coding tools (no ORM, SQL only in src/db/queries, ...)
├── claude.md              # extra Claude Code rules: plan mode for migrations/services
├── README.md              # setup steps for Windows, macOS, Linux
├── next.config.ts         # Cache Components OFF, 8 MB Server Action body limit
├── vitest.config.mts      # tests use TEST_DATABASE_URL, one file at a time
├── package.json           # scripts: dev, test, migrate, seed, typecheck
├── skills-lock.json       # the two Claude Code skills we installed (UI work)
├── .claude/skills/        # break-ui and emil-design-eng skill files
│
├── docs/
│   ├── requirements.md    # THE spec: roles, business rules BR-1..BR-19, requirements
│   ├── tracker.md         # phased task list + activity log
│   ├── notes.md           # architecture, decisions, AI workflow
│   ├── read.md            # short viva guide with questions and answers
│   └── read-details.md    # this file: the same, in full
│
├── db/
│   ├── migrations/               # 001 tables, 002 deposit, 003 duplicates, 004 login attempts
│   ├── seed.sql                  # demo data (truncates first)
│   └── seed-files/               # demo photos + a sample ID image, copied into storage/ by seed
│
├── scripts/
│   ├── migrate.mjs        # runs new migration files in a transaction, records them
│   └── seed.mjs           # runs seed.sql in a transaction, copies demo photos
│
├── storage/               # uploaded files (git-ignored, NOT in public/)
│   ├── items/             # item photos, served by /media/items/<file>
│   └── verification/      # ID documents, served to admins only
│
├── src/
│   ├── proxy.ts           # quick redirect to /login when there is no session cookie
│   ├── app/               # pages (page.tsx) and Server Actions (actions.ts)
│   │   ├── (auth)/        # login, register, logout ("(auth)" is not part of the URL)
│   │   ├── items/         # browse (page.tsx), new, mine, [id], [id]/edit, actions.ts
│   │   ├── bookings/      # my bookings, [id] detail, actions.ts (request, cancel, review)
│   │   ├── dashboard/     # owner dashboard, actions.ts (approve, reject, hand over, settle)
│   │   ├── profile/verify/# submit ID document
│   │   ├── admin/         # overview, verifications, [id]/document/route.ts
│   │   └── media/items/[filename]/route.ts  # serves item photos
│   ├── components/        # UI pieces only, no database code (ui/ = shared buttons, fields and
│   │                      #   badges; photos/ = upload and crop; rules in docs/design.md)
│   ├── db/
│   │   ├── index.ts       # connection pool, query(), withTransaction()
│   │   ├── errors.ts      # recognise PostgreSQL error codes 23505, 23514, 23P01, 23503/23001
│   │   └── queries/       # THE ONLY PLACE SQL LIVES: users, sessions, login attempts,
│   │                      #   verifications, items, bookings, deposits, reviews, admin
│   ├── services/          # multi-table flows in one transaction:
│   │                      #   booking-service, return-service, verification-service,
│   │                      #   item-service
│   ├── lib/
│   │   ├── auth/          # password.ts, tokens.ts, session.ts, guards.ts, constants.ts
│   │   ├── validation/    # Zod schemas: auth, item, booking, review, verification, id;
│   │   │                  #   form.ts = parseForm()
│   │   ├── uploads.ts     # file type/size checks, random file names
│   │   ├── dates.ts       # day counting, price, overdue, short date ranges
│   │   ├── initials.ts    # "Sita Rai" -> "SR" for avatars
│   │   ├── photo.ts       # crop arithmetic for the photo editor
│   │   └── money.ts       # formatRs()
│   └── types/             # TypeScript types for rows and forms
│
└── tests/
    ├── helpers/           # resetDb(), factories that insert sample rows
    ├── db/                # constraint and query tests (real database)
    ├── services/          # transaction tests (booking, return)
    └── lib/               # hashing, tokens, validation, dates, uploads
```

**The layering rule** (from `AGENTS.md` and `docs/notes.md`):

```
Page / Component  →  Server Action  →  Service (only if multi-step)  →  Query function  →  PostgreSQL
 (shows UI)          (guard + Zod)      (transaction, business rule)    (one SQL statement)
```

- **Reads:** a page (a server component) calls a query function directly.
- **Writes:** a form calls a Server Action in the `actions.ts` next to the page.
- **Services** exist only when several tables must change together.
- SQL uses `snake_case` (`price_per_day`); query functions rename columns to `camelCase`
  (`AS "pricePerDay"`), so pages never see raw rows.
- PostgreSQL `bigint` ids and `numeric` money arrive in JavaScript as **strings** (`"12"`,
  `"1500.00"`). That is why ids are checked with a regex (`/^\d{1,18}$/`), not as numbers.

---

## 6. Database deep dive

> **In short:** ten tables, each about one thing, linked to each other. The rules that matter most live in
> the database itself, so it refuses bad data even if our website has a bug.

Everything here is in `db/migrations/`: `001_init.sql` made the tables, and later files change
them one step at a time (`002` added the deposit to bookings,
`003` stops duplicate requests, `004` counts failed logins). A migration that already ran is
never edited, because `pnpm migrate` skips it.

### 6.1 Common choices in every table

- **Primary key** = the column that uniquely identifies a row. Every table except
  `login_attempts` (whose key is the email) uses
  `id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY`: PostgreSQL numbers rows 1, 2, 3...
  by itself (the modern, standard-SQL replacement for `SERIAL`). `bigint` = 64-bit integer.
- **Foreign key** = a column that must point at an existing row in another table
  (`renter_id` must be a real user). Each one has a deliberate **ON DELETE** rule: what
  happens to this row if the row it points to is deleted:
  - `CASCADE`: delete this row too (sessions go with their user).
  - `RESTRICT`: refuse the delete (an item with bookings cannot be deleted).
  - `SET NULL`: keep this row but blank the link.
- **CHECK** = a rule each row must satisfy (`price_per_day > 0`).
- **UNIQUE** = no two rows may have the same value(s).
- **NOT NULL** = the column must have a value.
- Timestamps are `timestamptz` (with time zone). Rental dates are plain `date` (no time),
  so there is no time-zone confusion about "which day".
- Money is `numeric(10,2)`: exact decimals, up to 99,999,999.99. Never `float`, which
  cannot store 0.1 exactly.
- Statuses are `text` + `CHECK (status IN (...))` rather than PostgreSQL `ENUM` types.
  Same protection, and easier to change later in a new migration.

### 6.2 The tables

#### `users`
Everyone who has an account, including the admin.

| Column | Type | Rules |
|---|---|---|
| `id` | bigint | PK, identity |
| `full_name` | text | NOT NULL, CHECK not blank (`length(trim(full_name)) > 0`) |
| `email` | text | NOT NULL; unique **ignoring case** (see index below) |
| `password_hash` | text | NOT NULL. Only the bcrypt hash, never the password |
| `phone` | text | nullable (optional) |
| `role` | text | NOT NULL, default `'user'`, CHECK in (`user`, `admin`) |
| `is_verified` | boolean | NOT NULL, default `false` |
| `created_at` | timestamptz | NOT NULL, default `now()` |

- `CREATE UNIQUE INDEX users_email_lower_key ON users (lower(email));` is an
  **expression index**: uniqueness is checked on the lower-cased email, so `Sita@x.com` and
  `sita@x.com` cannot both register. A plain `UNIQUE (email)` would allow both.

#### `sessions`
One row per logged-in browser.

| Column | Type | Rules |
|---|---|---|
| `id` | bigint | PK |
| `user_id` | bigint | NOT NULL, FK → users, **ON DELETE CASCADE** (user deleted ⇒ their sessions go) |
| `token_hash` | text | NOT NULL, **UNIQUE**. SHA-256 of the cookie token, never the token itself |
| `expires_at` | timestamptz | NOT NULL |
| `created_at` | timestamptz | NOT NULL default now() |

- Index `sessions_user_id_idx` on the foreign key.

#### `verification_requests`
ID documents waiting for, or already given, an admin decision.

| Column | Type | Rules |
|---|---|---|
| `id` | bigint | PK |
| `user_id` | bigint | NOT NULL, FK → users, **ON DELETE CASCADE** |
| `document_type` | text | NOT NULL, CHECK in (`citizenship`, `passport`, `driving_license`, `national_id`) |
| `document_path` | text | NOT NULL. A random file name inside `storage/verification/` |
| `status` | text | NOT NULL default `'pending'`, CHECK in (`pending`, `approved`, `rejected`) |
| `admin_id` | bigint | nullable FK → users, **ON DELETE SET NULL** (if an admin account is deleted, the decision stays, the "who" goes blank) |
| `admin_note` | text | nullable (rejection reason) |
| `submitted_at` | timestamptz | NOT NULL default now() |
| `reviewed_at` | timestamptz | nullable |

- Indexes on `user_id` and on `status` (the admin page lists `status = 'pending'`).
- **Partial unique index**: `CREATE UNIQUE INDEX verification_one_pending_per_user ON
  verification_requests (user_id) WHERE status = 'pending';` means *at most one pending
  request per user*. Old approved or rejected rows do not count, so a rejected user can
  submit again. A plain UNIQUE could not express "only while pending".

#### `categories`
| Column | Type | Rules |
|---|---|---|
| `id` | bigint | PK |
| `name` | text | NOT NULL, **UNIQUE**, CHECK not blank |

Seeded with 7 categories: Tools, Electronics, Camping & Outdoor, Cameras, Sports &
Fitness, Musical Instruments, Kitchen & Events.

#### `items`
| Column | Type | Rules |
|---|---|---|
| `id` | bigint | PK |
| `owner_id` | bigint | NOT NULL, FK → users, **ON DELETE RESTRICT** (cannot delete a user who owns items) |
| `category_id` | bigint | NOT NULL, FK → categories, **ON DELETE RESTRICT** |
| `title` | text | NOT NULL, CHECK not blank |
| `description` | text | NOT NULL default `''` |
| `price_per_day` | numeric(10,2) | NOT NULL, **CHECK > 0** |
| `security_deposit` | numeric(10,2) | NOT NULL default 0, **CHECK >= 0** |
| `condition` | text | NOT NULL, CHECK in (`new`, `like_new`, `good`, `fair`) |
| `city` | text | NOT NULL, CHECK not blank |
| `is_active` | boolean | NOT NULL default true (false = hidden from browsing) |
| `created_at` | timestamptz | NOT NULL default now() |

- Indexes: `owner_id`, `category_id` (foreign keys and filter), `city` and `price_per_day`
  (search filters).

#### `item_images`
| Column | Type | Rules |
|---|---|---|
| `id` | bigint | PK |
| `item_id` | bigint | NOT NULL, FK → items, **ON DELETE CASCADE** (photos go with the item) |
| `image_path` | text | NOT NULL, e.g. `/media/items/<uuid>.jpg` |
| `position` | smallint | NOT NULL default 0, CHECK >= 0 (photo order) |

- `UNIQUE (item_id, position)`: two photos of one item cannot share a position. This UNIQUE
  also gives an index that starts with `item_id`, which serves the foreign key.

#### `bookings` (the most important table)
| Column | Type | Rules |
|---|---|---|
| `id` | bigint | PK |
| `item_id` | bigint | NOT NULL, FK → items, **ON DELETE RESTRICT** (keeps history: BR-15) |
| `renter_id` | bigint | NOT NULL, FK → users, **ON DELETE RESTRICT** |
| `start_date`, `end_date` | date | NOT NULL, both **inclusive** |
| `total_price` | numeric(10,2) | NOT NULL, CHECK >= 0. Price **frozen at request time** (BR-4) |
| `security_deposit` | numeric(10,2) | NOT NULL, CHECK >= 0. Deposit **frozen at request time** (BR-5) |
| `status` | text | NOT NULL default `'pending'`, CHECK in (`pending`, `approved`, `rejected`, `cancelled`, `active`, `completed`) |
| `created_at` | timestamptz | NOT NULL default now() |
| `decided_at` | timestamptz | when approved/rejected/cancelled |
| `handed_over_at` | timestamptz | when it became active |
| `returned_at` | timestamptz | when it was completed |
| `return_note` | text | condition note at return |

Constraints:
```sql
CONSTRAINT bookings_dates_valid CHECK (end_date >= start_date),

-- BR-6: two approved/active bookings of the same item may not overlap.
-- Both dates are inclusive, hence '[]'.
CONSTRAINT bookings_no_overlap EXCLUDE USING gist (
  item_id WITH =,
  daterange(start_date, end_date, '[]') WITH &&
) WHERE (status IN ('approved', 'active'))
```

**The exclusion constraint, in plain English:** "no two rows may exist where the item is
the same (`=`) AND the date ranges overlap (`&&`), counting only rows whose status is
approved or active."
- `daterange(start, end, '[]')` builds a range value; `'[]'` means both ends are included,
  so 1–3 Dec and 3–5 Dec **do** clash (both have 3 Dec), but 1–3 and 4–6 do not.
- `&&` is PostgreSQL's "overlaps" operator for ranges.
- `USING gist`: the check needs a **GiST index** (a kind of index that understands ranges
  and "overlaps"). A plain B-tree index only understands `=`, `<`, `>`.
- `btree_gist` extension (`CREATE EXTENSION IF NOT EXISTS btree_gist;` at the top of the
  file): GiST does not support plain `=` on a `bigint` by default. This extension adds it,
  so `item_id WITH =` can sit in the same constraint as the date range.
- `WHERE (status IN ('approved', 'active'))`: pending requests may overlap (BR-7); only
  confirmed bookings block dates. Cancelled/rejected/completed bookings free the dates.
- If a statement would break it, PostgreSQL raises error **23P01** (exclusion violation).
  Analogy: a hotel's booking system that physically will not let two confirmed guests have
  the same room on the same night, no matter which program sends the request.

Why a plain UNIQUE or CHECK cannot do this: UNIQUE only compares equal values; CHECK only
sees one row. Overlap is a comparison between *rows*, which is exactly what EXCLUDE is for.

**A second exclusion constraint** (`003_no_duplicate_requests.sql`, BR-18) stops one renter from
sending the same request again and again:
```sql
EXCLUDE USING gist (
  item_id WITH =, renter_id WITH =, daterange(start_date, end_date, '[]') WITH &&
) WHERE (status = 'pending')
```
Same idea with `renter_id` added, and only for pending rows. *Different* renters may still ask for
the same dates (BR-7). The action turns 23P01 into "You already asked for this item on these dates".

- Indexes: `bookings_item_status_idx (item_id, status)` (most booking lookups filter by
  item and status), `bookings_renter_id_idx (renter_id)`.

#### `login_attempts`
Wrong passwords in a row, per email: `email` (PK), `failed_count`, `last_failed_at`. It has no foreign
key to `users` on purpose: an email without an account is counted and locked the same way, so the lock
message does not reveal who is registered. A successful login deletes the row.
`recordFailedLogin` uses `INSERT ... ON CONFLICT (email) DO UPDATE`: add the row, or if it is already
there, add 1 to it, in one statement.

#### `deposits`
One per approved booking.

| Column | Type | Rules |
|---|---|---|
| `id` | bigint | PK |
| `booking_id` | bigint | NOT NULL, **UNIQUE**, FK → bookings, **ON DELETE CASCADE** |
| `amount` | numeric(10,2) | NOT NULL, CHECK >= 0, copied from the booking at approval (BR-5) |
| `status` | text | NOT NULL default `'held'`, CHECK in (`held`, `refunded`, `partially_refunded`, `forfeited`) |
| `refunded_amount` | numeric(10,2) | NOT NULL default 0 |
| `reason` | text | why money was kept |
| `created_at` | timestamptz | NOT NULL default now() |
| `settled_at` | timestamptz | when it was settled |

- `UNIQUE (booking_id)` makes the relationship **one-to-one**: one booking, at most one deposit.
- Three table-level CHECKs make the deposit internally consistent. The database itself
  enforces business rule BR-12:

```sql
CONSTRAINT deposits_refund_in_range CHECK (refunded_amount >= 0 AND refunded_amount <= amount),

CONSTRAINT deposits_status_matches_amounts CHECK (
  (status = 'held'               AND refunded_amount = 0 AND settled_at IS NULL) OR
  (status = 'refunded'           AND refunded_amount = amount AND settled_at IS NOT NULL) OR
  (status = 'forfeited'          AND refunded_amount = 0 AND settled_at IS NOT NULL) OR
  (status = 'partially_refunded' AND refunded_amount > 0 AND refunded_amount < amount
                                 AND settled_at IS NOT NULL)
),

CONSTRAINT deposits_reason_required CHECK (
  status NOT IN ('partially_refunded', 'forfeited')
  OR (reason IS NOT NULL AND length(trim(reason)) > 0)
)
```
In words: you cannot refund more than the deposit or less than 0; the status must match
the numbers ("refunded" really means the full amount); and if the owner keeps any money, a
reason is compulsory.

- No separate index on `booking_id`: the UNIQUE constraint already creates one.

#### `reviews`
| Column | Type | Rules |
|---|---|---|
| `id` | bigint | PK |
| `booking_id` | bigint | NOT NULL, FK → bookings, **ON DELETE CASCADE** |
| `reviewer_id` | bigint | NOT NULL, FK → users, **ON DELETE RESTRICT** |
| `reviewee_id` | bigint | NOT NULL, FK → users, **ON DELETE RESTRICT** |
| `rating` | smallint | NOT NULL, **CHECK BETWEEN 1 AND 5** |
| `comment` | text | nullable |
| `created_at` | timestamptz | NOT NULL default now() |

- `UNIQUE (booking_id, reviewer_id)`: one review per person per booking. Both sides can
  review, because they are different reviewers.
- `CONSTRAINT reviews_not_self CHECK (reviewer_id <> reviewee_id)`: no self-reviews.
- Index on `reviewee_id` (to compute "a user's rating"). The UNIQUE covers `booking_id`.

### 6.3 Views

A **view** is a saved SELECT that you can query like a table. It stores no data itself.

```sql
-- BR-14: an item's rating = ratings that renters gave to the item's owner
-- on bookings of that item.
CREATE VIEW item_ratings AS
SELECT b.item_id,
       round(avg(r.rating), 2) AS average_rating,
       count(*)                AS review_count
FROM reviews r
JOIN bookings b ON b.id = r.booking_id
JOIN items i    ON i.id = b.item_id
WHERE r.reviewee_id = i.owner_id
GROUP BY b.item_id;
```
Plain English: for each item, average the ratings where the person being reviewed is the
item's owner (so the renter's opinion of that rental). Ratings the owner gave the renter
are excluded. **Used** by `findItemById` and `searchItems` (`LEFT JOIN item_ratings`).

```sql
CREATE VIEW available_items AS
SELECT i.*, c.name AS category_name, u.full_name AS owner_name,
       ir.average_rating, COALESCE(ir.review_count, 0) AS review_count
FROM items i
JOIN categories c ON c.id = i.category_id
JOIN users u      ON u.id = i.owner_id
LEFT JOIN item_ratings ir ON ir.item_id = i.id
WHERE i.is_active;
```
Active items with display details. **Honest note:** this view is created (the spec asked
for it), but the app does not use it. `searchItems` joins the tables itself, because it
also needs the first photo and a total count. Say so if asked.

### 6.4 Relationships and cardinality, in words

- A **user** has many **sessions**; a session belongs to one user. (1 : N)
- A **user** submits many **verification requests** over time (at most one pending). (1 : N)
- An **admin** (a user) reviews many verification requests; a request is reviewed by at
  most one admin (nullable). (1 : N, optional)
- A **category** has many **items**; each item has exactly one category. (1 : N)
- A **user** (as owner) has many **items**; each item has one owner. (1 : N)
- An **item** has many **images** (app allows up to 4 at creation). (1 : N)
- An **item** has many **bookings**; a **user** (as renter) has many bookings. (1 : N each)
  So `bookings` is effectively the **many-to-many** link between users and items, with extra
  facts (dates, price, status) on the link.
- A **booking** has zero or one **deposit**. (1 : 0..1, made one-to-one by `UNIQUE booking_id`)
- A **booking** has zero, one or two **reviews** (one from each participant). (1 : 0..2)
- A **user** writes many reviews (reviewer) and receives many (reviewee). (1 : N, twice)

### 6.5 ER diagram (matches the migrations 001 to 004)

Teammates: compare this with your diagram. Notation: `||--o{` = "exactly one to zero or
many", `|o--o{` = "zero or one to zero or many", `||--o|` = "one to zero or one".

```mermaid
erDiagram
    users ||--o{ sessions : "has"
    users ||--o{ verification_requests : "submits"
    users |o--o{ verification_requests : "reviews as admin"
    users ||--o{ items : "owns"
    categories ||--o{ items : "groups"
    items ||--o{ item_images : "has"
    items ||--o{ bookings : "is booked in"
    users ||--o{ bookings : "rents as renter"
    bookings ||--o| deposits : "has"
    bookings ||--o{ reviews : "receives"
    users ||--o{ reviews : "writes (reviewer)"
    users ||--o{ reviews : "receives (reviewee)"

    users {
        bigint id PK
        text full_name
        text email UK "unique on lower(email)"
        text password_hash
        text phone "nullable"
        text role "user | admin"
        boolean is_verified
        timestamptz created_at
    }
    sessions {
        bigint id PK
        bigint user_id FK "CASCADE"
        text token_hash UK
        timestamptz expires_at
        timestamptz created_at
    }
    verification_requests {
        bigint id PK
        bigint user_id FK "CASCADE"
        text document_type
        text document_path
        text status "pending | approved | rejected"
        bigint admin_id FK "SET NULL, nullable"
        text admin_note
        timestamptz submitted_at
        timestamptz reviewed_at
    }
    categories {
        bigint id PK
        text name UK
    }
    items {
        bigint id PK
        bigint owner_id FK "RESTRICT"
        bigint category_id FK "RESTRICT"
        text title
        text description
        numeric price_per_day "> 0"
        numeric security_deposit ">= 0"
        text condition "new | like_new | good | fair"
        text city
        boolean is_active
        timestamptz created_at
    }
    item_images {
        bigint id PK
        bigint item_id FK "CASCADE"
        text image_path
        smallint position "unique per item"
    }
    bookings {
        bigint id PK
        bigint item_id FK "RESTRICT"
        bigint renter_id FK "RESTRICT"
        date start_date
        date end_date
        numeric total_price
        numeric security_deposit
        text status "6 values"
        timestamptz created_at
        timestamptz decided_at
        timestamptz handed_over_at
        timestamptz returned_at
        text return_note
    }
    deposits {
        bigint id PK
        bigint booking_id FK, UK "CASCADE"
        numeric amount
        text status "held | refunded | partially_refunded | forfeited"
        numeric refunded_amount
        text reason
        timestamptz created_at
        timestamptz settled_at
    }
    reviews {
        bigint id PK
        bigint booking_id FK "CASCADE"
        bigint reviewer_id FK "RESTRICT"
        bigint reviewee_id FK "RESTRICT"
        smallint rating "1 to 5"
        text comment
        timestamptz created_at
    }
    login_attempts {
        text email PK "no foreign key, on purpose"
        integer failed_count "> 0"
        timestamptz last_failed_at
    }
```

There is also an 11th table, `schema_migrations (filename PK, applied_at)`, created by
`scripts/migrate.mjs` (not by the migration). It only records which migration files ran.

### 6.6 Why these ON DELETE choices

| FK | Rule | Reason |
|---|---|---|
| sessions.user_id | CASCADE | A session is meaningless without its user. |
| verification_requests.user_id | CASCADE | Same: it is the user's own paperwork. |
| verification_requests.admin_id | SET NULL | Keep the decision even if the admin account goes. |
| items.owner_id | RESTRICT | Don't silently delete someone's listings and their booking history. |
| items.category_id | RESTRICT | Can't delete a category that still has items. |
| item_images.item_id | CASCADE | Photos have no meaning without the item. |
| bookings.item_id / renter_id | RESTRICT | **BR-15**: booking history is a record; an item with bookings cannot be deleted (deactivate it instead). |
| deposits.booking_id | CASCADE | A deposit belongs to its booking. |
| reviews.booking_id | CASCADE | A review belongs to its booking. |
| reviews.reviewer_id / reviewee_id | RESTRICT | Don't lose ratings by deleting a user. |

In practice the RESTRICTs on bookings mean a booking can never be deleted through its item
or renter, so the CASCADEs from bookings to deposits/reviews are a safety default.

### 6.7 Normalization

**Normalization** = organizing tables so each fact is stored once, to avoid
contradictions when data changes.

- **1NF (first normal form):** every column holds one atomic value; no repeating groups.
  ✔ Photos are not `image1, image2, image3` columns; they are rows in `item_images`.
  Statuses are single values.
- **2NF:** 1NF + no column depends on only *part* of a composite key. ✔ Every table's
  primary key is a single column, so partial dependency is impossible.
- **3NF:** 2NF + no **transitive dependency** (a non-key column depending on another
  non-key column). ✔ For example, the category *name* is not stored in `items`; only
  `category_id` is, and the name lives in `categories`. Owner name is not stored on items
  or bookings; it is joined from `users`. Deposit details are in `deposits`, not as extra
  columns on `bookings`.
- So the schema is in **3NF** (and effectively **BCNF**, since every determinant is a key).

**Deliberate "looks redundant but isn't" columns. Be ready for these:**
- `bookings.total_price` and `bookings.security_deposit` look derivable from `items`. They are not:
  they are **historical snapshots** ("what you agreed to when you asked"). If the owner
  changes the price or deposit tomorrow, old bookings must not change (BR-4, BR-5). A different fact,
  so no 3NF violation.
- `users.is_verified` could be derived from "has an approved verification request". We
  keep it as a column on purpose, because every list/book action checks it, and the approval
  transaction keeps both in sync. This is a **controlled redundancy** for speed and
  simplicity; it is updated only by `approveVerification` in one transaction.
- `reviews.reviewee_id` can be worked out from the booking (the other participant). It is
  stored so "all ratings a user received" is a simple indexed query, and the database fills
  it in itself (`CASE WHEN b.renter_id = $2 THEN i.owner_id ELSE b.renter_id END`), so it
  can never disagree with the booking.
- Derived values that we do **not** store: "overdue" (BR-16) and ratings (view), so they
  can never go stale.

### 6.8 Status values and state machines

Status values (all `text` + CHECK):
- `users.role`: `user`, `admin`
- `verification_requests.status`: `pending`, `approved`, `rejected`
- `items.condition`: `new`, `like_new`, `good`, `fair`
- `bookings.status`: `pending`, `approved`, `rejected`, `cancelled`, `active`, `completed`
- `deposits.status`: `held`, `refunded`, `partially_refunded`, `forfeited`

**Booking state machine** (BR-9). Each arrow is one SQL `UPDATE` whose `WHERE` names the
status it moves *from*, so an out-of-order click matches no row and does nothing:

```mermaid
stateDiagram-v2
    [*] --> pending: renter requests (createBooking)
    pending --> approved: owner approves (approveBooking, transaction)
    pending --> rejected: owner rejects, or auto-rejected by an overlapping approval
    pending --> cancelled: renter cancels
    approved --> cancelled: renter or owner cancels (deposit refunded in full)
    approved --> active: owner hands over (handOverBooking)
    active --> completed: owner settles return (settleReturn, transaction)
    rejected --> [*]
    cancelled --> [*]
    completed --> [*]
```

**Verification state machine:**

```mermaid
stateDiagram-v2
    [*] --> pending: user uploads ID (only one pending at a time)
    pending --> approved: admin approves (and users.is_verified = true, same transaction)
    pending --> rejected: admin rejects with a note
    rejected --> [*]: user may submit a NEW request
    approved --> [*]
```

**Deposit state machine:**

```mermaid
stateDiagram-v2
    [*] --> held: created when booking is approved
    held --> refunded: approved booking cancelled, OR return settled with full refund
    held --> partially_refunded: return settled, 0 < refund < amount, reason given
    held --> forfeited: return settled, refund = 0, reason given
```

Honest point: the *transitions* are enforced by our UPDATE statements (`WHERE status = ...`),
not by a database trigger. Someone with direct SQL access could jump a status. The
*consistency* of each state (dates, amounts, reasons, no overlaps) **is** enforced by the
database itself.

### 6.9 Migrations and seeding

**Migration** = a SQL file that changes the schema. We keep them numbered
(`001` to `004` so far, the next would be `005_...`), and never edit one that has already run
(`claude.md`).

`scripts/migrate.mjs` (`pnpm migrate`, or `pnpm migrate:test` for the test DB):
1. Connects using `DATABASE_URL` (or `TEST_DATABASE_URL` when given the `test` argument).
   `node --env-file=.env.local` loads the file.
2. `CREATE TABLE IF NOT EXISTS schema_migrations (filename text PRIMARY KEY, applied_at ...)`.
3. Reads which files are already recorded, lists `db/migrations/*.sql` in name order.
4. For each new file: `BEGIN` → run the file → `INSERT INTO schema_migrations (filename)
   VALUES ($1)` → `COMMIT`; on error, `ROLLBACK` and stop. So a broken migration leaves
   nothing half-applied, and re-running is safe.

`scripts/seed.mjs` (`pnpm seed`):
1. Runs all of `db/seed.sql` inside one `BEGIN`/`COMMIT` (rollback on error).
2. `seed.sql` starts with `TRUNCATE users, sessions, ... RESTART IDENTITY CASCADE;`
   (empties every table and resets the id counters).
3. Inserts with fixed ids using `OVERRIDING SYSTEM VALUE` (needed because the ids are
   `GENERATED ALWAYS`), then `setval(pg_get_serial_sequence(...), max(id))` so new rows
   continue after the seeded ids.
4. Dates are relative to `current_date`, so the demo always has an overdue rental
   (booking 5 ended 3 days ago), one in progress, upcoming ones, etc.
5. Copies `db/seed-files/sample-id.png` → `storage/verification/` and the demo photos →
   `storage/items/`.

What the seed contains: 1 admin + 3 verified users + 1 unverified (with a pending ID
request); 7 categories; 10 items (item 10 deactivated) with 11 photos; 11 bookings covering
every status (4 completed, 2 active including 1 overdue, 1 approved, 2 pending, 1 rejected,
1 cancelled); 8 deposits (refunded, partially refunded, forfeited, held, and a refunded one
for the cancelled booking); 8 reviews. All passwords are the bcrypt hash of `demo1234`.

---

## 7. Queries explained

> **In short:** every SQL statement in the project, with what it does in plain words. You don't need to memorise
> them. Pick two or three (`createBooking`, `approveAsOwner`, `searchItems`) and be able to explain those.

All in `src/db/queries/`. Every value is a `$n` **placeholder** (the value is sent to the
database separately from the SQL text). Query helper: `query(text, params)` in
`src/db/index.ts`. It uses the pool; inside a transaction the same function runs on that
transaction's connection (`runOn`, section 8.1).

Some column lists are long and used twice, so they are constants pasted into the SQL text:
`USER_COLUMNS`, `COLUMNS` (verifications), `JOINED_COLUMNS` (bookings) and `FIRST_IMAGE` (an
item's first photo). They are fixed strings in our code, never input, so this is still safe.

### 7.1 Auth (users.ts, sessions.ts)

**`createUser`**: register.
```sql
INSERT INTO users (full_name, email, password_hash, phone)
VALUES ($1, $2, $3, $4)
RETURNING id, full_name AS "fullName", email, phone, role,
  is_verified AS "isVerified", created_at AS "createdAt"
```
Inserts the user (email trimmed and lower-cased in JS first), and `RETURNING` gives back the
new row without a second query. `role` and `is_verified` use their defaults (`user`,
`false`). A duplicate email throws error **23505** (unique violation), which the register
action turns into "An account with this email already exists". The password hash is
deliberately *not* in the returned columns.

**`findUserByEmail`**: login only.
```sql
SELECT id, full_name AS "fullName", ..., password_hash AS "passwordHash"
FROM users
WHERE lower(email) = lower($1)
```
`lower(email)` matches the expression index, so the lookup is fast and case-insensitive.

**`findUserByTokenHash`**: "who is logged in?" on every request.
```sql
SELECT u.id, u.full_name AS "fullName", u.email, u.phone, u.role,
       u.is_verified AS "isVerified", u.created_at AS "createdAt"
FROM sessions s
JOIN users u ON u.id = s.user_id
WHERE s.token_hash = $1 AND s.expires_at > now()
```
A **JOIN** combines rows from two tables where the condition matches. Finds the session by
the hashed token, *only if not expired*, and returns its user. Expired = no row = logged out.

**`createSession`**: `INSERT INTO sessions (user_id, token_hash, expires_at) VALUES ($1, $2, $3)`.
**`deleteSession`**: `DELETE FROM sessions WHERE token_hash = $1` (logout).

### 7.2 Verification (verifications.ts, users.ts)

**`createVerificationRequest`**: `INSERT INTO verification_requests (user_id, document_type,
document_path) VALUES ($1, $2, $3) RETURNING ...`. If the user already has a pending one,
the partial unique index throws 23505 → "You already have a request waiting for review".

**`listPendingRequests`**: admin's queue, oldest first, with applicant name and email:
```sql
SELECT verification_requests.id, user_id AS "userId", document_type AS "documentType", ...,
       u.full_name AS "userFullName", u.email AS "userEmail"
FROM verification_requests
JOIN users u ON u.id = user_id
WHERE status = 'pending'
ORDER BY submitted_at, verification_requests.id
```
Only `id` needs its table name in front, because `users` has an `id` too.

**`reviewRequest`**: approve or reject:
```sql
UPDATE verification_requests
SET status = $2, admin_id = $3, admin_note = $4, reviewed_at = now()
WHERE id = $1 AND status = 'pending'
RETURNING user_id AS "userId"
```
`AND status = 'pending'` means a request can be reviewed only once. If two admins click at
the same moment, only one UPDATE matches; the other gets no row → "already reviewed".

**`setUserVerified`**: `UPDATE users SET is_verified = $2 WHERE id = $1` (run inside the
approval transaction with `tx`).

**`findLatestRequestForUser`**: `... WHERE user_id = $1 ORDER BY submitted_at DESC, id DESC
LIMIT 1` (the verify page shows your latest status).

### 7.3 Items and search (items.ts)

**`createItem`**: `INSERT INTO items (owner_id, category_id, title, description,
price_per_day, security_deposit, condition, city) VALUES ($1..$8) RETURNING id`. `owner_id`
comes from the session, never from the form.

**`updateItem`**: ownership inside the WHERE:
```sql
UPDATE items
SET category_id = $3, title = $4, description = $5, price_per_day = $6,
    security_deposit = $7, condition = $8, city = $9
WHERE id = $1 AND owner_id = $2
RETURNING id
```
If you are not the owner, the row simply does not match, nothing changes, and the function
returns `false`. Same pattern for `setItemActive` (`UPDATE items SET is_active = $3 WHERE id
= $1 AND owner_id = $2`) and `deleteItem` (`DELETE FROM items WHERE id = $1 AND owner_id = $2`).

**`deleteItem`**: `DELETE FROM items WHERE id = $1 AND owner_id = $2 RETURNING id`.
With bookings, the FK's `ON DELETE RESTRICT` refuses (BR-15). The action recognises that
error with `isDeleteBlocked` (`src/db/errors.ts`) and shows a friendly message. We do not
count bookings first, because one could arrive between the count and the delete.

**`findItemById`**: item page; one row with images gathered into an array:
```sql
SELECT i.id, i.owner_id AS "ownerId", ..., c.name AS "categoryName",
       u.full_name AS "ownerName", u.is_verified AS "ownerVerified",
       r.average_rating AS "averageRating",
       COALESCE(r.review_count, 0)::int AS "reviewCount",
       COALESCE(
         (SELECT array_agg(im.image_path ORDER BY im.position, im.id)
          FROM item_images im WHERE im.item_id = i.id),
         '{}'
       ) AS images
FROM items i
JOIN categories c ON c.id = i.category_id
JOIN users u      ON u.id = i.owner_id
LEFT JOIN item_ratings r ON r.item_id = i.id
WHERE i.id = $1
```
- `LEFT JOIN item_ratings`: keep the item even if it has no reviews (rating is NULL).
  A normal (inner) JOIN would drop unreviewed items.
- `COALESCE(x, 0)` = "x, or 0 if x is NULL".
- `array_agg(...)` in a **subquery** collects all photo paths into one array, in order.
- `::int` is a type cast (count returns bigint, which `pg` would give as a string).

**`listItemsByOwner`**: "My listings": includes inactive items, plus three **correlated
subqueries** (subqueries that run per row): first photo (`FIRST_IMAGE`), total booking count,
pending count.

**`listCities`**: `SELECT DISTINCT city FROM items WHERE is_active ORDER BY city` (city dropdown).

**`listCategoriesWithItems`**: the category tiles on the home page, each with its lowest price:
```sql
SELECT c.id, c.name, min(i.price_per_day) AS "minPrice"
FROM categories c
JOIN items i ON i.category_id = c.id AND i.is_active
GROUP BY c.id, c.name
ORDER BY c.name
```
`GROUP BY` makes one row per category and `min()` picks the lowest price in it. The inner
JOIN leaves out categories with nothing to rent.

**`searchItems`**: the browse page; the one query whose *shape* changes:
```ts
const where: string[] = ["i.is_active"];
const values: unknown[] = [];
const placeholder = (value: unknown) => `$${values.push(value)}`;  // adds value, returns "$n"

if (filters.q) {
  const like = `%${escapeLike(filters.q)}%`;
  where.push(`(i.title ILIKE ${placeholder(like)} ESCAPE '\\' OR i.description ILIKE ${placeholder(like)} ESCAPE '\\')`);
}
if (filters.category) where.push(`i.category_id = ${placeholder(filters.category)}`);
if (filters.city) where.push(`i.city ILIKE ${placeholder(filters.city)}`);
if (filters.minPrice !== undefined) where.push(`i.price_per_day >= ${placeholder(filters.minPrice)}`);
if (filters.maxPrice !== undefined) where.push(`i.price_per_day <= ${placeholder(filters.maxPrice)}`);
if (filters.from && filters.to) {
  where.push(`NOT EXISTS (
     SELECT 1 FROM bookings b
     WHERE b.item_id = i.id
       AND b.status IN ('approved', 'active')
       AND (
         daterange(b.start_date, b.end_date, '[]')
           && daterange(${placeholder(filters.from)}::date, ${placeholder(filters.to)}::date, '[]')
         OR (b.status = 'active' AND b.end_date < ${placeholder(todayISO())}::date)
       )
   )`);
}
```
Final SQL:
```sql
SELECT i.id, i.title, i.price_per_day AS "pricePerDay", ..., c.name AS "categoryName",
       u.full_name AS "ownerName", r.average_rating AS "averageRating",
       COALESCE(r.review_count, 0)::int AS "reviewCount",
       (SELECT im.image_path FROM item_images im
         WHERE im.item_id = i.id ORDER BY im.position, im.id LIMIT 1) AS "image",   -- FIRST_IMAGE
       count(*) OVER () AS total
FROM items i
JOIN categories c ON c.id = i.category_id
JOIN users u      ON u.id = i.owner_id
LEFT JOIN item_ratings r ON r.item_id = i.id
WHERE <the pieces joined with AND>
ORDER BY i.created_at DESC, i.id DESC
LIMIT $n OFFSET $m
```
- The SQL *text* is assembled only from fixed strings in our code; every user value goes
  into `values` and appears as `$1, $2...`. So typing SQL into the search box cannot
  change the query.
- `ILIKE` = case-insensitive pattern match. `%word%` = "contains word".
- `escapeLike` turns `%`, `_` and `\` into literal characters (with `ESCAPE '\'`).
  Parameters stop SQL injection, but inside a LIKE pattern `%` still means "anything", so
  searching for `%` would match every item. That was a real bug (section 15).
- `NOT EXISTS (...)`: "keep the item only if there is no approved/active booking
  overlapping the chosen dates". Same overlap logic as the exclusion constraint.
- **How the dates get there:** `DateRangeField` keeps the two days in hidden inputs named
  `from` and `to`, so the browser puts them in the URL (`/items?from=2026-12-27&to=2026-12-29`).
  `searchSchema` checks them. Each result links to `/items/9?from=...&to=...`, and the item
  page fills in the booking form from that. Nothing is reserved until the owner approves.
- Pending requests do not hide an item. An overdue item (`active`, end date before today) is
  hidden for any dates until the owner settles the return, because it is not back yet.
- **Pagination:** `PAGE_SIZE = 9`; `LIMIT 9 OFFSET (page-1)*9`. `count(*) OVER ()` is a
  **window function**: it adds the total number of matching rows to every row, so one query
  gives both the page and the total (for "page 2 of 5").
- `ORDER BY created_at DESC, id DESC`: newest first; `id` breaks ties so paging is stable.
- The Zod `searchSchema` (`src/lib/validation/item.ts`) cleans the URL first: junk values
  are dropped, an empty price box is "not given" (not 0), one date means that single day,
  and reversed dates or prices are swapped.

**`addItemImages`**: one INSERT with several value groups:
`INSERT INTO item_images (item_id, image_path, position) VALUES ($1, $2, $3), ($1, $4, $5)...`.
The number of `($…)` groups is built from the array length (a fixed shape), and the values
are parameters.

### 7.4 Bookings (bookings.ts)

**`createBooking`**: request (BOOK-1). An `INSERT ... SELECT` enforces BR-2 inside SQL:
```sql
INSERT INTO bookings (item_id, renter_id, start_date, end_date, total_price, security_deposit)
SELECT i.id, $2, $3, $4, $5, i.security_deposit
FROM items i
WHERE i.id = $1 AND i.is_active AND i.owner_id <> $2
RETURNING id
```
Plain English: "insert a booking for this item *only if* the item exists, is active, and
its owner is not the renter." If any check fails, the SELECT returns no row, so nothing is
inserted and we return `null`. Status defaults to `pending`. The price is calculated in JS
(`totalPrice()` in `src/lib/dates.ts` = days × price per day, both dates inclusive) and
stored (BR-4). The deposit is copied from the item inside the INSERT, so it never comes from the
browser and the owner cannot raise it later (BR-5; before migration 002 they could).

**`hasClashingBooking`**: friendly pre-check before inserting:
```sql
SELECT 1 FROM bookings
WHERE item_id = $1
  AND status IN ('approved', 'active')
  AND daterange(start_date, end_date, '[]') && daterange($2::date, $3::date, '[]')
LIMIT 1
```
Gives "Those dates are already booked". The real guarantee is the exclusion constraint.

**`approveAsOwner`** (and `rejectAsOwner`, the same without the date line):
```sql
UPDATE bookings b
SET status = 'approved', decided_at = now()
FROM items i
WHERE b.id = $1
  AND i.id = b.item_id
  AND i.owner_id = $2
  AND b.status = 'pending'
  AND b.start_date >= $3::date      -- $3 is todayISO()
RETURNING b.id
```
- `UPDATE ... FROM items` = an UPDATE that joins another table (PostgreSQL syntax), so we can
  check the *item's* owner.
- `b.status = 'pending'` names the status it moves from. This is how BR-9 is enforced:
  approving a cancelled booking simply matches nothing.
- `b.start_date >= $3` refuses an **expired** request (BR-17). "Expired" is worked out from the
  date, like "overdue", so nothing has to run every night to mark old requests. `isExpired()` in
  `src/lib/dates.ts` gives the same answer for the pages, which move it to past bookings.

**`handOverAsOwner`**: same shape (`approved` → `active`, stamps `handed_over_at`), plus one more
condition: `AND b.start_date <= $3::date`, where `$3` is `todayISO()`. Without it, two friends could
hand over and settle a future booking in seconds and give each other 5 stars. It is a separate query
because approving must still work for future dates. We pass `todayISO()` instead of using
`current_date`, which follows the database's time zone.

**`cancelBookingAsParticipant`**: both cancel rules in one WHERE:
```sql
UPDATE bookings b
SET status = 'cancelled', decided_at = now()
FROM items i
WHERE b.id = $1
  AND i.id = b.item_id
  AND (   (b.renter_id = $2 AND b.status IN ('pending', 'approved'))
       OR (i.owner_id  = $2 AND b.status = 'approved'))
RETURNING b.id
```

**`rejectOverlappingPending`**: BR-7, a **self-join** (the table joined with itself):
```sql
UPDATE bookings other
SET status = 'rejected', decided_at = now()
FROM bookings approved
WHERE approved.id = $1
  AND other.item_id = approved.item_id
  AND other.id <> approved.id
  AND other.status = 'pending'
  AND daterange(other.start_date, other.end_date, '[]')
      && daterange(approved.start_date, approved.end_date, '[]')
RETURNING other.id
```
"Find the booking just approved; reject every *other pending* booking for the same item
whose dates overlap it."

**`completeBookingAsOwner`**: step 1 of settling:
```sql
UPDATE bookings b
SET status = 'completed', returned_at = now(), return_note = $3
FROM items i
WHERE b.id = $1 AND i.id = b.item_id AND i.owner_id = $2 AND b.status = 'active'
RETURNING b.id
```

**`findBookingForParticipant`**: booking detail page; `... WHERE b.id = $1 AND
(b.renter_id = $2 OR i.owner_id = $2)`. Anyone else gets no row → 404.

**`listBookingsForRenter` / `listBookingsForOwner`**: same joined columns
(`JOINED_COLUMNS` + `JOINS`): bookings joined with items, users **twice** (aliases `owner`
and `renter`, because both are users), and `LEFT JOIN deposits` (pending bookings have no
deposit yet). Filtered by `b.renter_id = $1` or `i.owner_id = $1`. Dates are formatted
with `to_char(b.start_date, 'YYYY-MM-DD')` so they arrive as plain strings, not
JavaScript Date objects with time-zone shifts.

**Contact details** (BR-19): `findBookingForParticipant` also selects phone and email, wrapped in
`CASE WHEN b.status IN ('approved', 'active') THEN owner.email END`. For any other status the
database returns NULL, so the page has nothing to leak. The lists never ask for them, and an
outsider gets no row at all.

**`ownerSummary`**: dashboard totals (DASH-2):
```sql
SELECT count(*)::int AS "completedCount",
       COALESCE(sum(b.total_price), 0) AS "totalIncome"
FROM bookings b
JOIN items i ON i.id = b.item_id
WHERE i.owner_id = $1 AND b.status = 'completed'
```
An **aggregate** (count, sum) over the owner's completed bookings. Uses the stored
`total_price`, so later price changes do not alter income.

### 7.5 Deposits and returns (deposits.ts)

**`createDepositForBooking`**: BR-5, amount copied **in SQL**:
```sql
INSERT INTO deposits (booking_id, amount)
SELECT b.id, b.security_deposit
FROM bookings b
WHERE b.id = $1
```
Status defaults to `held`. The amount comes from the **booking**, not the item: it is what the
renter agreed to when asking, even if the owner changed the item's deposit afterwards.

**`refundDepositInFull`**: BR-11 (cancel after approval):
```sql
UPDATE deposits
SET status = 'refunded', refunded_amount = amount, settled_at = now()
WHERE booking_id = $1 AND status = 'held'
RETURNING id
```
`refunded_amount = amount` copies another column of the same row. For a pending booking
there is no deposit, so it matches nothing, which is fine.

**`settleDeposit`**: step 2 of settling, with **CASE**:
```sql
UPDATE deposits
SET status = CASE WHEN $2::numeric = amount THEN 'refunded'
                  WHEN $2::numeric = 0      THEN 'forfeited'
                  ELSE 'partially_refunded' END,
    refunded_amount = $2,
    reason = $3,
    settled_at = now()
WHERE booking_id = $1 AND status = 'held'
RETURNING status
```
`CASE` = SQL's if/else. The database decides the status because only it knows the real
amount. The refund comes in as a **string** (`"1500.50"`) and becomes `numeric` in SQL, so
money never passes through a JavaScript float. If the refund is too big, or money is kept
without a reason, the CHECK constraints throw **23514** and the whole transaction rolls back.

### 7.6 Reviews and ratings (reviews.ts)

**`createReview`**: BR-13 in one `INSERT ... SELECT`:
```sql
INSERT INTO reviews (booking_id, reviewer_id, reviewee_id, rating, comment)
SELECT b.id, $2,
       CASE WHEN b.renter_id = $2 THEN i.owner_id ELSE b.renter_id END,
       $3, $4
FROM bookings b
JOIN items i ON i.id = b.item_id
WHERE b.id = $1
  AND b.status = 'completed'
  AND (b.renter_id = $2 OR i.owner_id = $2)
RETURNING id
```
- Inserts only if the booking is completed and the reviewer took part in it.
- The reviewee is computed by the database ("the other person"), so it can't be faked in
  the form.
- A second review by the same person hits `UNIQUE (booking_id, reviewer_id)` → 23505 →
  "You have already reviewed this booking". Rating 1–5 is checked by Zod *and* the CHECK.

**`listReviewsForItem`**: reviews on the item page: `... WHERE b.item_id = $1 AND
r.reviewee_id = i.owner_id ORDER BY r.created_at DESC`. Same rule as the view: only what
renters said about the owner, for this item.

**`userRating`**: BR-14, the owner rating:
`SELECT round(avg(rating), 2) AS average, count(*)::int AS count FROM reviews WHERE reviewee_id = $1`.

**`findReviewByReviewer`**: has this person already reviewed this booking? (shows the form
or their review).

### 7.7 Admin (admin.ts)

**`getAdminCounts`**: three **scalar subqueries** in one statement:
```sql
SELECT (SELECT count(*) FROM users)::int AS users,
       (SELECT count(*) FROM items)::int AS items,
       (SELECT count(*) FROM verification_requests WHERE status = 'pending')::int
         AS "pendingVerifications"
```

**`countBookingsByStatus`**: `SELECT status, count(*)::int AS count FROM bookings GROUP BY
status` (**GROUP BY** = one result row per status).

**`listOverdueRentals`**: BR-16 / ADM-2:
```sql
SELECT b.id, i.title AS "itemTitle", owner.full_name AS "ownerName",
       renter.full_name AS "renterName",
       to_char(b.end_date, 'YYYY-MM-DD') AS "endDate",
       ($1::date - b.end_date) AS "daysLate"
FROM bookings b
JOIN items i      ON i.id = b.item_id
JOIN users owner  ON owner.id = i.owner_id
JOIN users renter ON renter.id = b.renter_id
WHERE b.status = 'active' AND b.end_date < $1::date
ORDER BY b.end_date, b.id
```
"Overdue" is computed, never stored. Subtracting two dates in PostgreSQL gives a number of
days. Today's date (`$1`) comes from the app (`todayISO()`), so this list and the overdue
badges always agree on "today".

---

## 8. Transactions and concurrency

> **In short:** when several things must change together, either all of them happen or none. And when two people
> click at the same moment, the database makes sure only one of them wins.

**Transaction** = a group of queries that either all succeed or all fail. Analogy: a bank
transfer: taking money from A and adding it to B must both happen, or neither.
`BEGIN` starts it, `COMMIT` saves everything, `ROLLBACK` undoes everything since `BEGIN`.

### 8.1 Our helper: `withTransaction` (`src/db/index.ts`)

```ts
export async function withTransaction<T>(fn: (tx: Db) => Promise<T>): Promise<T> {
  const client = await pool.connect();          // borrow ONE connection
  try {
    await client.query("BEGIN");
    const result = await fn(runOn(client));     // the function gets this as tx
    await client.query("COMMIT");
    return result;
  } catch (err) {
    await client.query("ROLLBACK");             // any error = undo everything
    throw err;
  } finally {
    client.release();                           // give the connection back
  }
}
```
Why one borrowed connection: a **connection pool** keeps several open database connections.
A transaction lives on *one* connection, so every statement in it must use that same
connection (`tx`), not the pool. Query functions accept an optional `db` argument for
this, e.g. `approveAsOwner(..., tx)`.

`runOn(connection)` makes the small object with the `query` function. `runOn(pool)` is the
normal one; `runOn(client)` is `tx`. So both work the same way, only the connection differs.

### 8.2 Every place we use a transaction

| Where | Statements inside | What goes wrong without it |
|---|---|---|
| `approveBooking` (`src/services/booking-service.ts`) | 1. `lockItemOfBooking` 2. `approveAsOwner` pending → approved 3. `createDepositForBooking` 4. `rejectOverlappingPending` | An approved booking with no deposit; or overlapping requests left pending; or, if the exclusion constraint fires, a half-done approval. |
| `cancelBooking` (same file) | 1. `cancelBookingAsParticipant` 2. `refundDepositInFull` | A cancelled booking whose deposit is still "held". |
| `settleReturn` (`src/services/return-service.ts`) | 1. `completeBookingAsOwner` 2. `settleDeposit` | A booking marked completed while its deposit is unsettled, e.g. when the refund is invalid. |
| `approveVerification` (`src/services/verification-service.ts`) | 1. `reviewRequest` → approved 2. `setUserVerified(true)` | Request approved but user not verified (or the reverse). |
| `createItemWithImages` (`src/services/item-service.ts`) | 1. `createItem` 2. `addItemImages` | A listing without the photos the owner uploaded. |
| `updateItemWithImages` (same file) | 1. `updateItem` 2. `replaceItemImages` (delete old rows, insert new ones; skipped if no new photos) | Text saved but photos not, or an item left with no photos. |
| `scripts/migrate.mjs` | each migration file + its `schema_migrations` row | A half-created schema. |
| `scripts/seed.mjs` | the whole seed file | A half-loaded demo. |

Single-statement writes (reject booking, hand over, reject verification) don't need one:
one SQL statement is already atomic by itself.

### 8.3 The approval transaction, step by step

```ts
export async function approveBooking(bookingId: string, ownerId: string): Promise<ApproveResult> {
  try {
    return await withTransaction(async (tx) => {
      await lockItemOfBooking(bookingId, ownerId, tx); // SELECT ... FOR UPDATE on the item
      const moved = await approveAsOwner(bookingId, ownerId, tx);
      if (!moved) return "not-pending";            // not the owner, not pending any more, or expired
      await createDepositForBooking(bookingId, tx);  // BR-5
      await rejectOverlappingPending(bookingId, tx); // BR-7
      return "approved";
    });
  } catch (err) {
    if (isDateClash(err)) return "clash";  // BR-6: 23P01, exclusion violation
    throw err;
  }
}
```
1. The UPDATE changes the booking to `approved`. At that moment the row enters the
   exclusion constraint's `WHERE status IN ('approved','active')`, so PostgreSQL checks it
   against every other approved/active booking of that item.
2. If it overlaps one → error **23P01** → `withTransaction` rolls back → the action shows
   "dates already taken". Nothing changed.
3. Otherwise the deposit is inserted (amount copied from the booking) and overlapping pending
   requests are rejected → `COMMIT`.

**Why the lock?** Say requests A and B overlap and both are approved at the same moment. Without the
lock: transaction 1 updates A, transaction 2 updates B, then 1 wants to reject B (waits for 2) and
2 wants to reject A (waits for 1). Neither can go on: a **deadlock**. PostgreSQL stops one with error
`40P01`, and the owner saw an error page. The data was never wrong. With the lock, both need the same
item row first, so the second waits, and then finds its booking already rejected ("not-pending").
Only approvals of the *same item* wait for each other. The exclusion constraint is still what
guarantees no double-booking; the lock only makes the queue orderly.

### 8.4 The settle-return transaction

```ts
const reason = input.reason.trim() === "" ? null : input.reason.trim();  // "" → NULL so the CHECK sees it
try {
  return await withTransaction(async (tx) => {
    const completed = await completeBookingAsOwner(input.bookingId, input.ownerId, input.returnNote, tx);
    if (!completed) return "not-allowed";
    const settled = await settleDeposit(input.bookingId, input.refundAmount, reason, tx);
    if (!settled) throw new Error(`Booking ${input.bookingId} has no held deposit`);  // forces rollback
    return "done";
  });
} catch (err) {
  if (isCheckViolation(err)) return "invalid-refund";   // 23514 → friendly message
  throw err;
}
```
The validation of the refund amount is done by the **database CHECK constraints**, not by
JavaScript. If step 2 fails, step 1 (booking completed) is rolled back too. This is tested:
`tests/services/return-service.test.ts`, "rollback: a failure on the deposit changes nothing".

### 8.5 Concurrency (two people clicking at the same time)

We use PostgreSQL's default isolation level, **READ COMMITTED**, and one explicit lock
(`SELECT ... FOR UPDATE` on the item while approving, section 8.3). Safety comes from three things,
and the lock is there to avoid deadlocks, not to keep the data right:

1. **Conditional UPDATEs** ("compare-and-set"). Every status change says what it moves
   *from*: `WHERE id = $1 AND status = 'pending'`. PostgreSQL locks a row while updating it.
   If two transactions update the same row, the second **waits** for the first to finish,
   then re-checks its WHERE against the new row. The status is no longer `pending`, so it
   matches nothing. Example: two admins approve the same verification → one succeeds, the
   other sees "already reviewed". Double-clicking "Approve" can't create two deposits
   (and `UNIQUE (booking_id)` on deposits would refuse a second one anyway).
2. **The exclusion constraint.** If two transactions try to confirm overlapping bookings of
   the same item at the same moment, the second one's check sees the first's uncommitted
   row, waits for it, and after the first commits it fails with 23P01. (In the app the lock
   makes the second approval wait even earlier.) Double booking
   is impossible even under concurrency, which an "if no clash then insert" check in
   JavaScript could not guarantee (both could pass the check before either inserts).
3. **UNIQUE constraints / unique indexes**: duplicate email, second pending verification,
   second review, second deposit are all refused by the database.

Where we *don't* protect: creating a booking request runs a clash check and then an insert
(not atomic). That's fine, because requests from different renters may overlap; the real check
happens at approval. The same renter asking twice is refused by `bookings_no_duplicate_request`.

---

## 9. Authentication (who are you?)

> **In short:** how the site knows it's really you. Passwords are stored scrambled, and after logging in your
> browser carries a random code that is valid for 7 days.

### 9.1 Register (`src/app/(auth)/register/actions.ts` → `registerAction`)

1. Form fields: `fullName`, `email`, `phone` (optional), `password`, `confirmPassword`
   (`src/components/auth/register-form.tsx`).
2. Zod `registerSchema` (`src/lib/validation/auth.ts`): name 2–100 chars; valid email,
   trimmed and lower-cased; phone empty or 7–20 of digits/`+`/`-`/spaces; password at
   least 8 characters and **at most 72 bytes** (bcrypt ignores anything after 72 bytes);
   passwords must match.
3. `hashPassword(password)` → bcrypt hash.
4. `createUser(...)` inserts. Duplicate email → 23505 → field error on email.
5. `startSession(user.id)`: logged in straight away, redirected to `/`.

### 9.2 Login (`src/app/(auth)/login/actions.ts` → `loginAction`)

1. Zod `loginSchema`. Bad input → "Enter a valid email and your password."
   Then `isLoginLocked(email)`: after 5 wrong passwords in a row the email is locked for 15 minutes.
   While locked, even the right password is refused.
2. `findUserByEmail(email)`.
3. **Always** run one bcrypt comparison, even if the email does not exist (compares
   against `DUMMY_PASSWORD_HASH`). Otherwise "unknown email" would answer instantly and
   "wrong password" slowly, and an attacker could time responses to discover which
   emails have accounts (**user enumeration**).
4. Wrong email *or* wrong password → the same message: "Incorrect email or password.", and
   `recordFailedLogin(email)` adds 1 to the count.
5. Success → `clearFailedLogins(email)` → `startSession(user.id)` → redirect `/`.

### 9.3 Logout (`src/app/(auth)/actions.ts` → `logoutAction`)
`endSession()`: hash the cookie's token, `DELETE FROM sessions WHERE token_hash = $1`,
delete the cookie, redirect to `/login`. Because sessions live in the database, logout
*really* ends the session. (With a self-contained token like a JWT, a stolen token keeps
working until it expires. That's why we chose a sessions table.)

### 9.4 Password hashing with bcrypt (`src/lib/auth/password.ts`)

- **Hash** = a one-way scramble: easy to compute from the password, practically
  impossible to reverse. We store only the hash; at login we hash what was typed and compare.
- **Salt** = random data mixed into each password before hashing. bcrypt generates a new
  salt every time and stores it inside the hash string, so two users with the same password
  get different hashes, and precomputed "rainbow tables" are useless.
- **Cost factor** `COST = 10` = bcrypt repeats its work 2¹⁰ = 1024 times. Each +1 doubles
  the time. A login takes a fraction of a second; an attacker trying billions of guesses
  is slowed enormously.
- A hash looks like `$2b$10$WehpcSk0ln5pHObGU26ky.Zr...`: `2b` = algorithm version,
  `10` = cost, next 22 characters = salt, rest = the hash.
- **Why not plain SHA-256 for passwords?** SHA-256 is designed to be *fast* (billions per
  second on a GPU), which helps attackers guess. bcrypt is deliberately *slow* and salted.
- `verifyPassword` = `bcrypt.compare(plain, hash)`: reads the salt and cost from the hash,
  re-hashes, compares.

### 9.5 Sessions (`src/lib/auth/tokens.ts`, `session.ts`)

**Session** = the server's memory that "this browser is logged in as user 12".

`startSession(userId)`:
1. `generateSessionToken()` = `randomBytes(32).toString("base64url")`: 256 random bits,
   impossible to guess.
2. Store `hashSessionToken(token)` = SHA-256 hex of the token in `sessions.token_hash`,
   with `expires_at` = now + **7 days** (`SESSION_DURATION_MS`).
3. Give the browser the *raw* token in a cookie named `rentify_session`:

| Cookie setting | Value | Meaning |
|---|---|---|
| `httpOnly` | true | JavaScript in the page cannot read it (stops XSS from stealing it) |
| `sameSite` | `"lax"` | Not sent on cross-site POSTs (CSRF protection) |
| `secure` | true in production | Only sent over HTTPS in production |
| `path` | `/` | Sent for the whole site |
| `expires` | 7 days | Same as the database row |

- **Why hash the token?** If the database leaked, the attacker would have only hashes,
  and a hash cannot be put in a cookie to log in. **Why SHA-256 is OK here but not for
  passwords:** the token is already 256 random bits, so there's nothing to guess; slowness
  isn't needed.
- `getCurrentUser()` (wrapped in React `cache()` so it runs once per request): read the
  cookie → hash → `findUserByTokenHash` (which also checks `expires_at > now()`) → user or
  null.
- **Where it's checked:** in the guards (section 10), in pages, in the admin document route,
  and in the navbar to show the right links.
- Expired sessions are simply ignored by the query. They are not deleted automatically
  (see limitations).

---

## 10. Authorization and roles (what are you allowed to do?)

> **In short:** knowing who you are isn't enough; we also check what you may do. The strongest check is in the
> SQL itself: you can only change rows that belong to you.

**Authentication** = proving who you are. **Authorization** = what you are allowed to do.

### 10.1 Three layers

1. **`src/proxy.ts`** (Next.js 16's renamed "middleware"; it runs before the page).
   For `/dashboard/*`, `/bookings/*`, `/profile/*`, `/admin/*`, `/items/new`: if there is
   **no session cookie at all**, redirect to `/login`. It does *not* check the database, so
   it is only a convenience ("optimistic"), never the real check. A fake cookie gets past
   it, and then layer 2 stops it.
2. **Guards** (`src/lib/auth/guards.ts`), called at the top of every Server Action and
   protected page:
   - `requireUser()`: valid session or redirect `/login`.
   - `requireVerified()`: logged in and `isVerified`, else redirect
     `/profile/verify?required=1` (BR-1).
   - `requireRole("admin")`: logged in and `role === 'admin'`, else **404** (`notFound()`),
     so normal users can't even tell admin pages exist.
3. **Ownership in SQL**: `WHERE id = $1 AND owner_id = $2` (items),
   `AND i.owner_id = $2` (bookings), `(b.renter_id = $2 OR i.owner_id = $2)` (booking
   detail). Another user's row simply doesn't match. Nothing is changed or shown, and
   pages answer with 404 instead of "forbidden" so they don't confirm the row exists.

### 10.2 Roles

| Role | How you get it |
|---|---|
| Visitor | Not logged in |
| User | Register (role `user`, `is_verified = false`) |
| Verified user | Admin approves your ID document |
| Owner | A verified user who listed the item in question |
| Renter | The user who requested the booking in question |
| Admin | `role = 'admin'`, only via seed data (`admin@rentify.test`) |

### 10.3 Permissions table

| Action | Visitor | User (unverified) | Verified user | Owner (of that item) | Renter (of that booking) | Admin | Enforced by |
|---|---|---|---|---|---|---|---|
| Browse, search, view item | ✔ | ✔ | ✔ | ✔ (also own inactive items) | ✔ | ✔ | public pages; inactive item 404 for non-owners |
| Register / log in | ✔ | n/a | n/a | n/a | n/a | n/a | login/register pages redirect home if already logged in |
| Submit ID for verification | ✗ | ✔ (one pending) | already verified | | | | `requireUser`, partial unique index |
| List a new item | ✗ | ✗ → sent to verify | ✔ | | | ✗ → sent to `/admin` | `requireVerified` |
| Edit / deactivate / delete item | ✗ | | ✗ (not theirs) | ✔ (delete only with 0 bookings) | | ✗ | `requireUser` + `owner_id` in WHERE; RESTRICT FK |
| Request a booking | ✗ | ✗ → sent to verify | ✔ (not own item) | ✗ own item | | ✗ → sent to `/admin` | `requireVerified` + `owner_id <> $2` in INSERT |
| Approve / reject / hand over / settle | ✗ | | | ✔ | ✗ | ✗ | `requireUser` + `i.owner_id = $2` + status in WHERE |
| Cancel booking | ✗ | | | ✔ if approved | ✔ if pending/approved | ✗ | `cancelBookingAsParticipant` WHERE |
| View booking detail | ✗ | | | ✔ | ✔ | ✗ (404) | `findBookingForParticipant` |
| Review | ✗ | | | ✔ once, if completed | ✔ once, if completed | ✗ | INSERT ... SELECT + UNIQUE |
| Admin overview, verifications | ✗ | ✗ (404) | ✗ (404) | | | ✔ | `requireRole("admin")` |
| View an ID document | ✗ (404) | ✗ (404) | ✗ (404) | | | ✔ | route checks `role === "admin"` |

(Admins manage the site, they don't trade on it. `requireVerified()` checks the role first and
sends an admin to `/admin`, so listing and booking are refused on the server, not just hidden.)

---

## 11. Security

> **In short:** we never trust what comes from the browser. Everything is checked again on the server, and what
> you type is never treated as SQL.

### 11.1 SQL injection prevention

**SQL injection** = an attacker typing SQL into a form so the database runs *their* code.

**Bad (we never do this):**
```ts
// If email is:  ' OR '1'='1
// the SQL becomes: SELECT * FROM users WHERE email = '' OR '1'='1'   → every user!
query(`SELECT * FROM users WHERE email = '${email}'`);
```

**Good (what `findUserByEmail` in `src/db/queries/users.ts` does):**
```ts
query(`SELECT ... FROM users WHERE lower(email) = lower($1)`, [email.trim()]);
```
With a **parameterized query**, `pg` sends the SQL text and the values *separately*
(PostgreSQL's extended protocol). The database parses the SQL first, with `$1` as a slot;
the value is only ever treated as data. `' OR '1'='1` is just a weird email that matches
nobody.

Where the SQL shape varies (search filters, multi-row image insert), the text is built **only from fixed strings in our code**, and
values still go through `$n`. Even the test helper `resetDb` builds `TRUNCATE` from table
names read from the database catalog, not from input.

Separate trap: LIKE wildcards (`%`, `_`) are escaped by `escapeLike` (section 7.3).

### 11.2 Input validation with Zod (`src/lib/validation/`)

Every Server Action checks its input right after the guard. Actions with a real form use
`parseForm(schema, formData, keep)` (`form.ts`). It runs `schema.safeParse(...)` and gives back
either the clean data, or `failed`: the error for each field plus what was typed, so the form
can be filled in again. `keep` lists the fields to give back; passwords are never in it. Login
calls `safeParse` itself, because it shows one general message. The schemas:
- `auth.ts`: register/login (email format, password 8 chars to 72 bytes, phone pattern).
- `item.ts`: title 3–120, description ≤ 2000, category id digits, price Rs 1 to 1,000,000,
  deposit ≥ 0, both with at most 2 decimals, condition enum, city 2–80; `searchSchema` for URL filters (forgiving).
- `booking.ts`: real calendar dates (`z.iso.date()`, so 30 February is refused), end ≥ start, at
  most 90 days, start not in the past (BR-3); refund as
  a string matching `^\d{1,8}(\.\d{1,2})?$`; note 3–500 chars.
- `review.ts`: rating integer 1–5, comment ≤ 1000.
- `verification.ts`: document type enum, rejection note 3–500.
- `id.ts`: ids are `^\d{1,18}$`. `idSchema` is used by the buttons that only send an id and by
  pages with an id in the URL; `idWithMessage("...")` is the same rule with its own message.

The price cap and the 90 days belong together: 1,000,000 × 90 = 90,000,000, which fits
`total_price numeric(10,2)` (up to 99,999,999.99). With only the 90-day rule, the old price limit of
9,999,999 would still overflow.

Defence in depth: most rules are *also* in the database (CHECKs), so bypassing the form
still fails.

### 11.3 File uploads (`src/lib/uploads.ts`)

- **Size:** max 5 MB per image (`MAX_IMAGE_BYTES`), max 4 photos per upload
  (`MAX_ITEM_IMAGES`). Next.js allows 8 MB request bodies for Server Actions
  (`next.config.ts`).
- **Type:** only `image/jpeg` and `image/png`, and since the browser-reported type can be
  faked, we also check the file's **magic bytes** (first bytes: `FF D8 FF` for JPEG,
  `89 50 4E 47` for PNG).
- **Names:** saved as `randomUUID().jpg/png`, never the user's file name, with
  `flag: "wx"` (fail rather than overwrite).
- **ID documents are private:** stored in `storage/verification/`, outside `public/`,
  so there is no URL to them. Only `src/app/admin/verifications/[id]/document/route.ts`
  serves them, after checking `role === "admin"`. Everyone else gets the same 404 as a
  missing file. Headers: `Cache-Control: private, no-store`, `X-Content-Type-Options: nosniff`.
- **Item photos** are public but served by `src/app/media/items/[filename]/route.ts`
  from `storage/items/` (because files added to `public/` after a production build are not
  served). Missing file → redirect to `/placeholder.svg`.
- **Path traversal** (`../../etc/passwd` tricks) is blocked with `path.basename()` (in
  `inStorage`, which builds every path) and an extension allow-list (`.jpg`, `.png`).
- **One set of functions, two folders:** `save`, `read` and `remove` take the folder name. ID
  documents and item photos each have their own small functions on top, so the two never mix.
- Failed requests clean up after themselves: orphan files are deleted if the database
  insert fails.

**Before the upload: the photo editor (runs in the browser only)**

The server code above did not change for this. The browser prepares the photo, then the form
sends it through the same `images` or `document` field as before.

1. The user picks a file in `<PhotoInput>` (`src/components/photos/photo-input.tsx`).
2. `makePhotoFile()` (`src/components/photos/draw.ts`) opens it with `createImageBitmap`,
   draws it on a `<canvas>`, and saves the canvas as a new JPG. The longest side is at most
   1600 px for item photos and 2000 px for ID documents, so the text on an ID stays readable.
3. **Adjust** opens `photo-editor.tsx`: whole photo or 4:3 crop, drag, zoom, rotate. It only
   changes five values (`PhotoEdit`: `turns, crop, zoom, x, y`). ID documents get Rotate only,
   so nobody cuts off part of an ID by accident.
4. `src/lib/photo.ts` turns those values into the box to keep. It is plain arithmetic with
   no browser code, so it is tested (`tests/lib/photo.test.ts`).
5. The new file is put back into the file field with a `DataTransfer` object, because a page
   is not allowed to build a file field's list directly.

- **Why shrink?** Four photos of 5 MB each would be 20 MB, but a request may only be 8 MB.
- **Bonus:** drawing the photo again drops hidden data, such as the GPS position phones store.
- **Is this security?** No. A user can skip the browser code, so the server still checks size,
  type and magic bytes on every file.
- **Showing photos:** the item page uses `<WholePhoto>` (`object-contain`, nothing cut off,
  with a blurred copy behind it). Cards use `object-cover`, which crops, so the grid stays even.

### 11.4 Other protections in the code

- Generic errors: same login message for both failures; 404 (not 403) for other people's
  items, bookings and admin pages.
- Timing-safe login (dummy bcrypt compare).
- `import "server-only"` in `db/`, `services/`, `lib/auth/`: the build fails if browser
  code imports them.
- Secrets (`DATABASE_URL`) only in `.env.local`, which is git-ignored, as are `storage/`
  and uploads.
- Cookies httpOnly + sameSite=lax + secure in production. Next.js Server Actions also only
  accept POST requests and compare the request's Origin with the host, which together with
  sameSite protects against CSRF.
- React escapes everything it renders, so user text (titles, reviews) can't inject HTML
  (XSS).

### 11.5 Honest weaknesses (say these before the examiner finds them)

- **The login lock is per email.** 5 wrong passwords lock that email for 15 minutes
  (`login_attempts`), so someone can lock another person out on purpose, and one attacker can still
  try one password on many emails. Limiting by IP address as well would help. Many requests sent at
  the very same moment can also slip past the count.
- **Expired sessions are never cleaned up** (ignored, not deleted). No "log out everywhere".
- No email verification or password reset.
- The browser makes a new copy of each photo, which drops hidden data such as GPS. The server
  does not, so someone who skips the browser code can still upload a photo with that data.
- Status *transitions* are enforced by our queries, not a database trigger.
- See section 16 for the bugs.

---

## 12. Feature by feature: UI → action → query → database

| Feature | UI (page / component) | Server Action / route | Service | Query functions | Tables |
|---|---|---|---|---|---|
| Register | `app/(auth)/register/page.tsx`, `components/auth/register-form.tsx`, `auth-card.tsx` | `registerAction` | — | `createUser`, `createSession` | users, sessions |
| Login | `app/(auth)/login/page.tsx`, `login-form.tsx`, `auth-card.tsx` | `loginAction` | — | `isLoginLocked`, `findUserByEmail`, `recordFailedLogin`, `clearFailedLogins`, `createSession` | login_attempts, users, sessions |
| Logout | avatar menu (`layout/user-menu.tsx`) | `logoutAction` | — | `deleteSession` | sessions |
| Submit ID | `app/profile/verify/page.tsx`, `verification/verify-form.tsx` | `submitVerificationAction` (`requireUser`) | — | `createVerificationRequest` (+ `saveVerificationDocument`) | verification_requests |
| Admin review | `app/admin/verifications/page.tsx`, `reject-form.tsx` | `approveAction`, `rejectAction` (`requireRole("admin")`) | `approveVerification` (transaction), `rejectVerification` | `reviewRequest`, `setUserVerified`, `listPendingRequests` | verification_requests, users |
| View ID document | `<img>` on admin page | `admin/verifications/[id]/document/route.ts` | — | `findRequestById` | verification_requests |
| Create listing | `app/items/new/page.tsx` (`requireVerified`), `items/item-form.tsx` | `createItemAction` (`requireVerified`) | `createItemWithImages` (transaction) | `createItem`, `addItemImages` | items, item_images |
| Edit listing | `app/items/[id]/edit/page.tsx` | `updateItemAction` (`requireUser`) | `updateItemWithImages` (transaction) | `updateItem`, `replaceItemImages` | items, item_images |
| Deactivate / reactivate | item page buttons | `setActiveAction` (hidden `itemId`, `isActive`) | — | `setItemActive` | items |
| Delete | item page button | `deleteItemAction` | — | `findItemById`, `deleteItem` | items (+ images cascade) |
| My listings | `app/items/mine/page.tsx` | — (read) | — | `listItemsByOwner` | items, item_images, bookings |
| Browse / search | `app/items/page.tsx`, `items/item-filters.tsx`, `item-card.tsx`, `date-range-field.tsx`; home `app/page.tsx`, `search-bar.tsx`, `category-tiles.tsx` | — (read, URL params) | — | `searchItems`, `listCategories`, `listCities`, `listCategoriesWithItems` | items, categories, users, item_ratings, item_images, bookings |
| Item detail | `app/items/[id]/page.tsx` | — (read) | — | `findItemById`, `listReviewsForItem`, `userRating` | items, item_ratings, reviews… |
| Request booking | `bookings/booking-form.tsx` on the item page | `requestBookingAction` (`requireVerified`) | — | `findItemById`, `hasClashingBooking`, `createBooking` | bookings |
| My bookings | `app/bookings/page.tsx`, `booking-row.tsx`, `status-badge.tsx` | `cancelBookingAction` | `cancelBooking` (transaction) | `listBookingsForRenter`, `cancelBookingAsParticipant`, `refundDepositInFull` | bookings, deposits |
| Owner dashboard | `app/dashboard/page.tsx` (pending / approved / active / past groups, overdue count, totals) | `approveBookingAction`, `rejectBookingAction`, `handOverAction`, `cancelBookingAction` | `approveBooking` (transaction), `rejectBooking`, `handOverBooking`, `cancelBooking` | `listBookingsForOwner`, `listItemsByOwner`, `ownerSummary`, + the status queries | bookings, deposits, items |
| Settle return | `bookings/settle-form.tsx` on the dashboard | `settleReturnAction` | `settleReturn` (transaction) | `completeBookingAsOwner`, `settleDeposit` | bookings, deposits |
| Booking detail + deposit | `app/bookings/[id]/page.tsx` | — (read) | — | `findBookingForParticipant`, `findReviewByReviewer` | bookings, items, users, deposits, reviews |
| Review | `reviews/review-form.tsx` on booking detail | `reviewBookingAction` (`requireUser`) | — | `createReview` | reviews |
| Admin overview + overdue | `app/admin/page.tsx` | — (read, `requireRole`) | — | `getAdminCounts`, `countBookingsByStatus`, `listOverdueRentals` | users, items, bookings, verification_requests |
| Item photos | `<img src="/media/items/...">` | `app/media/items/[filename]/route.ts` | — | — (disk) | — |

How a form talks to a Server Action: `<form action={approveBookingAction}>` with
`<input type="hidden" name="bookingId" value=...>`. Next.js turns the function into a
POST endpoint automatically. Forms that show errors get a `FormState` back
(`{ error, fieldErrors, values }`, `src/types/forms.ts`). Button-only actions redirect with
`?ok=...` or `?error=...` in the URL.

**The shared pieces.** Code that several features need is written once:

| Piece | Where | What it does |
|---|---|---|
| `<Field>` | `components/ui/field.tsx` | A label, the input (its children) and the first error under it |
| `useFormAction(action)` | `components/ui/use-form-action.ts` | Wraps React's `useActionState`: gives the form its `formAction`, `errors` and `values`, and shows a general error as a toast |
| `<ActionButton>` | `components/ui/action-button.tsx` | A whole form with one button. `fields={{ bookingId }}` become the hidden inputs |
| `<SubmitButton>` | `components/ui/submit-button.tsx` | The button inside every such form: spinner, no double click |
| `<AuthCard>` | `components/auth/auth-card.tsx` | The card around the login and register forms |
| `parseForm()` | `lib/validation/form.ts` | Checks a form with Zod (section 11.2) |
| `readItemForm()` | `app/items/actions.ts` | What creating and editing an item share: check the text, save the photos |
| `finish()` | `app/dashboard/actions.ts` | How dashboard actions end: refresh the pages, redirect with the result |

Each action still starts with its own guard (`requireUser()` and so on), so you can see at the
top of every action who may use it.

---

## 13. Testing

- **Tool:** Vitest. **Command:** `pnpm test` (`vitest run`).
- **Numbers today:** **218 tests in 26 files, all passing** (run on 23 Dec 2026).
  The spec originally planned about 10–15; the suite grew
  phase by phase.
- **Separate database:** `vitest.config.mts` reads `TEST_DATABASE_URL` and sets it as
  `DATABASE_URL` for the tests, so the app's db code talks to `rentify_test` and **never**
  the real database. `tests/db/connection.test.ts` checks exactly that.
- `fileParallelism: false`: files run one at a time because they share one database.
- `resetDb()` (`tests/helpers/db.ts`) truncates every table before each test file/test.
- `tests/helpers/factories.ts`: small parameterized INSERT helpers (`createUser`,
  `createItem`, `createBooking`, `createScenario`), plus `findBookingById` and
  `findDepositByBooking` to read back what a service stored. Only tests need those two.
- `server-only` is replaced by an empty stub in tests (it throws outside Next.js).

| File | Tests | What it proves |
|---|---|---|
| `tests/db/constraints.test.ts` | 19 | The **database itself** refuses bad data: duplicate email (any case) 23505; price ≤ 0 23514; delete item with bookings 23503/23001; end before start; overlapping approved bookings 23P01; overlapping *pending* allowed; back-to-back allowed; same dates on different items allowed; one deposit per booking; deposit status/amount consistency; reason required; rating 1–5; one review per person; no self-review; `item_ratings` counts only owner ratings; one pending verification; resubmit after rejection. |
| `tests/db/transaction.test.ts` | 3 | `withTransaction` commits all, rolls back all when JS throws, rolls back when the DB rejects a statement. |
| `tests/services/booking-service.test.ts` | 30 | BR-2 own item refused; inactive item refused; approve creates held deposit with the item's amount; overlapping pending auto-rejected, others untouched; clash → nothing changed; non-owner can't approve; can't approve twice; reject; cancel rules + full refund; cancelling frees dates; hand over, not before the start date; deposit fixed at request time; expired requests; two approvals at once; no duplicate requests; contact details only when approved or active; visibility of bookings. |
| `tests/services/return-service.test.ts` | 8 | Full, partial, zero refund; zero deposit; **rollback** when refund too large or reason missing; only owner; only active, only once. |
| `tests/db/items.test.ts` | 12 | create/update/deactivate/delete with ownership; cascade images; booking counts. |
| `tests/db/search.test.ts` | 18 | every filter; `'; DROP TABLE items; --` treated as text; `%`/`_` match themselves; date availability; overdue items hidden; pagination; cities; categories with their lowest price. |
| `tests/db/reviews.test.ts` | 10 | BR-13 rules, BR-14 averages, owner summary, admin counts, overdue report. |
| `tests/db/verifications.test.ts` | 8 | submit, approve (user verified in same transaction), reject with note, no double review. |
| `tests/db/users.test.ts`, `sessions.test.ts` | 4 + 5 | create user (lower-cased email, no hash returned); session lookup, expiry, deletion. |
| `tests/services/item-service.test.ts` | 6 | an item and its photos are saved together or not at all; new photos replace the old ones; only the owner can edit. |
| `tests/db/pending-count.test.ts` | 1 | the number on the dashboard badge. |
| `tests/lib/*.test.ts` | 93 total | photo crop maths, password hashing, tokens, login generic error, login lock and guards (`auth-flow`), all Zod schemas, dates and price, money format, upload checks (magic bytes, size), image limits. |
| `tests/db/connection.test.ts` | 1 | connected to the test DB. |

**Rule we followed** (`AGENTS.md`): write the failing test first for database and service
logic. *"A test that cannot fail proves nothing"*: after writing one, break the code on
purpose and confirm it goes red. UI is checked by hand, with no UI tests.

The RESTRICT test accepts **two error codes** (`DELETE_BLOCKED_CODES = ["23503", "23001"]`)
because PostgreSQL reports a RESTRICT violation as 23503 (foreign key violation) or 23001
(restrict violation) depending on the version (section 15).

---

## 14. How we built it with AI

### 14.1 The professor's AI rule
AI is allowed, but **every member must understand everything**. The viva can ask which tools
we used (not just web chat), skills, MCPs, our AI workflow, how we instructed the AI, and
how we reviewed its output.

### 14.2 Tools and what each was used for

| Tool | What it is | What we used it for |
|---|---|---|
| **Claude Code** | Anthropic's AI coding agent that runs in the terminal, reads the repo and edits files | Most of the implementation from Phase 6 on (bookings, deposits/returns, reviews, dashboards, hardening), the UI restyle, fixes, the AI-driven demo run in the browser, tracker updates. Also run with a different **free model plugged in** through an API. |
| **opencode** | An open-source terminal coding agent, used with free models | Basic SQL drafts (early schema/query drafts). |
| **Claude (web chat)**, **ChatGPT**, **DeepSeek**, **Kimi** (web chats) | Chat assistants in the browser | Finalising the spec, tracker and notes after our team call; documentation; and some code blocks that Himanchal copied into the project and adapted by hand. |
| **Claude Code skills** | Instruction packs Claude Code loads for a kind of task | `break-ui` (stress-test UI with worst-case data) and `emil-design-eng` (UI polish guidance), both from `emilkowalski/skills`, pinned in `skills-lock.json`, used for UI work. |
| **MCPs** | Plug-ins that give an AI access to outside tools/services | **None** used for building the project (kept simple on purpose). |

(After the build, on 6 Dec, we installed **graphify**, a skill that turns the codebase into
a searchable graph, only to reduce token usage while preparing these docs. It's not part
of the app.)

### 14.3 Workflow: spec-driven, phase by phase

1. **Team call → spec.** All three of us (Himanchal, Pariskrit, Sonam) sat on a video call
   and drafted the spec (`docs/requirements.md`), the phased plan (`docs/tracker.md`) and
   the notes (`docs/notes.md`) together. We then finalised them with ChatGPT and Claude chat.
   The spec is the **source of truth**: it numbers every business rule (BR-1 to BR-19) and
   requirement (AUTH-1, BOOK-2, …), so prompts and tests can point at them.
2. **Rules file for the AI.** `AGENTS.md` lists hard rules (no ORM; every value a
   placeholder; SQL only in `src/db/queries/`; multi-table writes in `withTransaction`;
   guard + Zod first in every Server Action; ownership in WHERE; status changes name their
   "from" status; `server-only`; failing test first; no features outside the spec).
   `claude.md` adds: use **plan mode** for anything touching `db/migrations/` or
   `src/services/`, and never edit an applied migration.
3. **Key design discussed as a team first.** `001_init.sql`, auth and the UI restyle came
   out of short team discussions; opencode helped with a basic SQL draft; Himanchal refined it.
4. **Per phase in Claude Code:** use **plan mode** to plan the phase (Claude reads the spec
   and tracker and proposes the steps and files), review and adjust the plan, then **execute
   it step by step**: failing test → query function → Server Action → page → click-through
   → tick the task in `tracker.md` and add a line to its Activity log (which says "AI draft,
   reviewed by developer" for each phase).
5. **Hand work alongside.** Some smaller code blocks came from web chats (Claude, ChatGPT,
   DeepSeek, Kimi) and were pasted in and modified by hand to fit our rules.

### 14.4 How the output was reviewed

- Himanchal reviewed every change: the diffs, every **SQL query**, and the **UI** in the
  browser.
- Ran `pnpm test` and `pnpm typecheck` after each task; tests are written to be able to fail.
- Seeded a **fresh database** and clicked through the flows; the full demo was run twice
  on a fresh seed (tracker activity log, 19 Nov), which caught the US-style timestamps
  and the search-filter bugs.
- **AI mistakes caught in review** (examples to quote):
  - `todayISO()` used the UTC date, so in Nepal (UTC+5:45) "today" was yesterday until
    05:45 a.m. Found while reviewing; now it always uses Nepal's date, with a test.
  - The first booking draft checked ownership as a separate step instead of in the
    UPDATE's WHERE, and the service read the deposit amount itself instead of leaving it to
    SQL. Himanchal instructed Claude Code to move ownership into the WHERE clauses and copy
    the deposit amount inside the INSERT ... SELECT (commit "Verification, items, search and bookings (Phases 4 to 6); tracker updated", whose message says "ownership in UPDATE
    WHERE clauses, deposit amount copied in SQL (no SQL in service)").
  - An AI-written test assumed one PostgreSQL error code (23503); on our machine it was
    23001. Caught because we ran the tests instead of trusting them.
  - Search: an empty price box became 0 and matched nothing; one date or reversed dates
    crashed `daterange`. Caught on a fresh seed (commit "Fix search: empty price boxes, one-date and reversed ranges; add listCities").

### 14.5 Timeline from git (`git log`)

| Date | What happened |
|---|---|
| 31 Oct | Spec, tracker, notes drafted (team call + AI) |
| 1 Nov | Next.js app created |
| 2 Nov | pg, zod, bcryptjs, shadcn added; folder structure; docs committed |
| 12 Nov | Database setup + first tests; auth AI draft reviewed and tested |
| 19 Nov | Signup/login working; Phases 4–6 (verification, items, search, bookings); Phase 7 (deposits/returns); Phase 8 (reviews, dashboards); Phase 9 (hardening, README); then fresh-clone fixes for Windows, seed photos, and the whole UI restyle (tokens, navbar, cards, forms, pages), money formatting, search filter fixes |
| 22 Dec | Item and photo writes in one transaction; new look, photo editor, avatar menu, toasts, search by dates; then a refactor: 5 packages removed and repeated code merged, checked by comparing the old and new pages |
| 23 Dec | Project review 1: deposit fixed at request time, hand-over and approval date checks, item lock, date and price limits, no duplicate requests, contact details, login lock, GitHub Actions |

---

## 15. Problems we hit and how we fixed them

1. **"Server Action unavailable" (409) on the admin reject button.** Himanchal rewrote the
   form twice chasing it. The real cause: a **stale `next start` process** still serving
   an *old build* after rebuilding. **Lesson:** when behaviour is impossible, suspect the
   environment before the code. (Now in `AGENTS.md` and the README troubleshooting table.)
2. **Uploaded photos 404'd in a production build.** Next.js serves the `public/` folder as
   it was at build time; files written there later are not served. **Fix:** moved item
   photos to `storage/items/` behind a route handler `/media/items/<file>`
   (`src/app/media/items/[filename]/route.ts`).
3. **Searching for `%` returned every item.** Parameterized queries stop SQL injection but
   don't escape **LIKE wildcards**. **Fix:** `escapeLike()` + `ESCAPE '\'` in `searchItems`.
4. **Cache Components broke `/register`** ("blocking route" error). With Next.js 16's
   Cache Components on, any page that reads cookies or the database at request time is a
   build error. **Fix:** `cacheComponents: false` in `next.config.ts`; it's the wrong feature
   for a per-user app where every page is personal.
5. **Server Actions reject bodies over 1 MB.** A 5 MB ID photo failed with a raw 413
   ("payload too large"). **Fix:** `experimental.serverActions.bodySizeLimit: "8mb"`.
   Also: the item form had `encType="multipart/form-data"` set by hand; with Server Actions,
   React sets the encoding itself and warns, so it was removed (commit "Fix item form: drop encType on Server Action form").
6. **An AI-written test baked in a PostgreSQL version assumption.** `ON DELETE RESTRICT`
   reports **23503** on some versions and **23001** on ours. **Fix:** the test accepts either
   (`DELETE_BLOCKED_CODES` in `tests/db/constraints.test.ts`). Only found because we ran the
   tests.
7. **Two "it's broken" reports that were really unapplied patches**: `setUserVerified is not
   a function` and a missing validation module. Code from web chat had a step that was not
   copied in. Not bugs, just skipped copy steps. **Lesson:** apply the whole patch, then run
   typecheck.
8. **Small config traps:** `packageManager` pasted inside `"scripts"` in package.json; a
   trailing comma (invalid JSON); `vite` not resolvable under pnpm's strict linking (added
   as a dev dependency, since `vitest.config.mts` imports `loadEnv` from it); and a `.ts`
   Vitest config that had to become `.mts` (ES module).
9. **Type surprises from `pg`:** `bigint` ids and `numeric` money arrive as JavaScript
   **strings**, not numbers. **Fix:** ids validated as digit strings (`idSchema`, `/^\d{1,18}$/`), money
   kept as strings to SQL, `::int` casts on counts, `formatRs()` for display.
10. **Date off-by-one in Nepal.** `toISOString()` gives the UTC date. **Fix:**
    `todayISO()` in `src/lib/dates.ts` names the zone (`Asia/Kathmandu`), found in review.
11. **AI put logic in the wrong place**: ownership checked as a separate step instead of
    in the WHERE clause, and SQL in the service to fetch the deposit amount. Fixed on
    Himanchal's instruction (commit "Verification, items, search and bookings (Phases 4 to 6); tracker updated"); both are now hard rules in `AGENTS.md`.
12. **Search filters on a fresh seed:** empty price box → 0; single date / reversed range →
    `daterange` error. **Fix:** forgiving `searchSchema` (commit "Fix search: empty price boxes, one-date and reversed ranges; add listCities").
13. **Fresh clone on Windows was interrupted:** pnpm blocked esbuild's install script, and
    `pnpm typecheck` needed Next's generated route types. **Fix:** `allowBuilds` settled in
    `pnpm-workspace.yaml` (commit "Settle esbuild build approval so fresh installs work") and `typecheck` = `next typegen && tsc --noEmit`
    (commit "Make typecheck work on a fresh clone").
14. **US-style timestamps** on verification pages, found in demo run 1. **Fix:**
    `formatDateTime()` with `en-GB` everywhere (commit "Show all timestamps in one date format").

---

## 16. Limitations and future work

### Known bugs
None that we know of. Three were found and fixed on 22 Dec 2026, and the professor's project review 1
(B1 to B6, U1, S1) was fixed on 23 Dec 2026 (see the tracker log).

### Simplifications / gaps
- `available_items` view is defined but unused.
- There is no way to remove a single photo: uploading while editing replaces all of them.
- `docs/ai-usage.md` (in the tracker) doesn't exist.
- Rentify takes no money. The renter pays the deposit to the owner at hand-over and the app only
  keeps the record; the pages say so.
- The renter cannot mark an item as returned or object to a deduction. If the owner never settles,
  the deposit stays `held`. We would add a "returned" step for the renter and an admin to decide
  disputes.
- Two friends can still fake a rental that starts today and rate each other. The start-date check
  only stops ratings for rentals that have not begun.
- Login attempts are limited per email only (not per IP address), no session cleanup, no password reset or email verification.
- Item prices are validated as JavaScript numbers (`z.coerce.number`), while refunds are
  validated as strings. Consistent string handling would be cleaner.
- "Today" is always Nepal's date (`Asia/Kathmandu`); fine for a single-country app.
- Status transitions are enforced by queries, not triggers.
- Rejected/old ID documents stay in `storage/verification/` forever.

### What we'd add with more time
Real payments (escrow), chat between owner and renter, email/SMS notifications, maps,
calendar view of availability, a trigger or state table for status transitions, scheduled
cleanup of expired sessions, login limits per IP address, password reset, image re-encoding on the server, more admin
tools (suspend users, manage categories), and mobile polish.

---

## 17. Who did what

| Person | Responsibility |
|---|---|
| **Himanchal** | All code: database schema, queries, services, auth, UI, tests; directed and reviewed all AI output; ran the tools. |
| **Pariskrit** and **Sonam** | Documentation (proposal, report, ER diagram, etc.); initial scope, spec and notes discussions. |

All three drafted the spec, tracker and notes together on a video call, and the schema,
auth and UI direction came from short team discussions.

---

## 18. Glossary

| Term | Plain English |
|---|---|
| **Aggregate function** | `count`, `sum`, `avg`: compute one value from many rows. |
| **App Router** | Next.js's folder-based routing: `src/app/items/page.tsx` = the `/items` page. |
| **Atomic** | All-or-nothing; can't be half done. |
| **bcrypt** | A slow, salted password-hashing algorithm. |
| **BCNF** | Boyce–Codd normal form: a stricter 3NF where every determinant is a key. |
| **bigint** | 64-bit integer; arrives in JavaScript as a string through `pg`. |
| **btree_gist** | PostgreSQL extension letting GiST indexes handle `=` on normal columns. |
| **Cache Components** | A Next.js 16 feature for caching page parts; we turned it off. |
| **Canvas** (`<canvas>`) | A drawing area in the browser. We draw a photo on it to crop, rotate and shrink it. |
| **CASCADE / RESTRICT / SET NULL** | ON DELETE rules: delete children too / refuse / blank the link. |
| **CASE** | SQL's if/else inside a query. |
| **CHECK constraint** | A rule every row must satisfy. |
| **Concurrency** | Several users acting at the same time. |
| **Connection pool** | A set of open database connections reused by requests. |
| **Cookie** | A small value the browser stores and sends back on every request. |
| **Correlated subquery** | A subquery that runs once per row of the outer query. |
| **CSRF** | Cross-site request forgery: another site tricking your browser into submitting a form to ours. |
| **DataTransfer** | A browser object that holds files. We use it to put an edited photo back into a file field. |
| **daterange / `&&`** | A PostgreSQL range of dates / the "overlaps" operator. |
| **Exclusion constraint** | "No two rows may conflict" by a rule you choose (here: same item + overlapping dates). |
| **Expression index** | An index on a computed value, e.g. `lower(email)`. |
| **Foreign key (FK)** | A column that must reference an existing row in another table. |
| **GiST index** | An index type that understands ranges and overlaps. |
| **Hash** | One-way scramble of data. |
| **httpOnly** | Cookie flag: page JavaScript can't read it. |
| **ILIKE / LIKE** | Pattern matching (ILIKE ignores case); `%` = anything, `_` = one character. |
| **Index** | A lookup structure that makes searching a column fast (like a book's index). |
| **INSERT ... SELECT** | Insert rows produced by a query; if the query returns nothing, nothing is inserted. |
| **JOIN / LEFT JOIN** | Combine rows of two tables; LEFT keeps rows with no match. |
| **Magic bytes** | The first bytes of a file that identify its real type. |
| **MCP** | Model Context Protocol: plug-ins giving an AI access to outside tools. We used none. |
| **Migration** | A versioned SQL file that changes the schema. |
| **Normalization (1NF/2NF/3NF)** | Organizing tables so each fact is stored once. |
| **numeric(10,2)** | Exact decimal number, 10 digits, 2 after the point. |
| **object-contain / object-cover** | CSS for a photo in a frame: show all of it / fill the frame and cut the rest. |
| **ORM** | Object-Relational Mapper: a library that writes SQL for you. We don't use one. |
| **Parameterized query / placeholder** | SQL with `$1, $2` slots; values sent separately so they can't become code. |
| **Partial index** | An index (or unique rule) that covers only rows matching a WHERE. |
| **Plan mode** | Claude Code mode where it plans the changes first, without editing. |
| **Primary key (PK)** | The column that uniquely identifies a row. |
| **proxy.ts** | Next.js 16's name for middleware: code that runs before a page loads. |
| **Rate limiting** | Limiting how many attempts someone can make in a period. |
| **READ COMMITTED** | PostgreSQL's default isolation: each statement sees data committed before it started. |
| **Rollback** | Undo every change since BEGIN. |
| **Salt** | Random data added to a password before hashing. |
| **sameSite** | Cookie flag controlling whether it's sent on requests from other sites. |
| **Seed** | Demo data loaded into the database. |
| **Server Action** | A server function a form can call directly (Next.js); it becomes a POST endpoint. |
| **Server component** | A React component that runs on the server and can read the database. |
| **Session** | The server's record that a browser is logged in. |
| **SHA-256** | A fast hash function; fine for random tokens, bad for passwords. |
| **Skill (Claude Code)** | An instruction pack that teaches Claude Code how to do a type of task. |
| **SQL injection** | Attack where typed input gets executed as SQL. |
| **Transaction** | A group of queries that all succeed or all fail. |
| **UNIQUE** | No two rows may share the value(s). |
| **useFormStatus** | A React hook that tells a button when its own form is being sent. `<SubmitButton>` uses it for the spinner. |
| **User enumeration** | Discovering which emails have accounts from the app's responses. |
| **View** | A saved SELECT you can query like a table. |
| **Window function** | `count(*) OVER ()`: a calculation across rows that doesn't collapse them. |
| **XSS** | Cross-site scripting: injecting scripts into pages other users see. |
| **Zod** | A library that validates input against a schema. |
| **23505 / 23514 / 23503 / 23001 / 23P01** | PostgreSQL error codes: unique / check / foreign key / restrict / exclusion violation. |

---

## 19. Viva questions, with the technical names

[`read.md`](read.md) has the full list in everyday words. These are the same ideas with the exact names
from the code, plus a few questions about the website.

### Database

**How do you prevent double booking?**
The database refuses it. The exclusion constraint `bookings_no_overlap` says that no two approved or active bookings may have
the same item and overlapping dates: `(item_id WITH =, daterange(start_date, end_date, '[]') WITH &&) WHERE status IN
('approved', 'active')`. It needs the `btree_gist` extension. Because the rule is in the database, it holds even when two
approvals happen at the same moment.

**Why may waiting requests overlap?**
Because asking doesn't reserve anything. Only confirmed bookings block dates. When one request is approved, the others for
overlapping dates are rejected automatically, in the same transaction.

**Can you show a transaction?**
Open `approveBooking` in `src/services/booking-service.ts` or `settleReturn` in `src/services/return-service.ts`. Point at
`withTransaction` and explain that everything inside it happens together or not at all.

**What happens if the refund is bigger than the deposit?**
The CHECK `deposits_refund_in_range` refuses it with error 23514. The transaction rolls back, so the booking stays active, and
the owner sees a message next to the refund field.

**Which normal form are you in?**
3NF, and effectively BCNF. `total_price` and `security_deposit` on a booking look like copies, but they are snapshots of what was
agreed. `is_verified` is a small redundancy we chose on purpose.

**Why ON DELETE RESTRICT on bookings?**
To keep the rental history (BR-15). An item that was ever booked can't be deleted, only deactivated.

**Why is the deposit stored on the booking as well as on the item?**
The item holds what the owner asks *now*. The booking holds what the renter agreed to. Before migration 002, the owner could
raise the deposit after the request.

**What if two overlapping requests are approved at the same moment?**
`SELECT ... FOR UPDATE` on the item makes the second approval wait. When its turn comes, its request has already been rejected.
Without the lock this was a deadlock (40P01). The exclusion constraint is still what guarantees the dates.

**What is overdue?**
A booking with status `active` whose `end_date` is before today. We work it out each time and never store it (BR-16).

**Why `todayISO()` and not `current_date`?**
`current_date` follows the time zone of the database. We want one "today" everywhere, and that is always Nepal's.

**Why 90 days and Rs 1,000,000?**
Together they give a highest total of Rs 90,000,000, which fits in `numeric(10,2)`.

**How do you recognise a database error?**
Each kind has a code. `src/db/errors.ts` has a small function for each: `isUniqueViolation`, `isDeleteBlocked`,
`isCheckViolation`, `isDateClash`. The action or service then turns it into a message people understand.

**Why no ORM?**
It was the professor's rule. It also means we can read and explain every query.

### Login and security

**How are passwords stored?**
As a bcrypt hash with cost 10 and a random salt. Never as plain text.

**How do sessions work?**
At login we make 32 random bytes and put them in an httpOnly cookie. The `sessions` table only stores the SHA-256 hash of them.
A session ends after 7 days, or when you log out, which deletes the row.

**Why is `login_attempts` not a column on `users`?**
Emails without an account must be locked in the same way. Otherwise the lock would show an attacker which emails have accounts.

**How do you stop SQL injection?**
Every value goes in through a `$n` placeholder. In the search, the shape of the query changes with the filters, but it is only put
together from fixed pieces of our own text. `searchItems` is a good one to show.

**What stops someone from editing another person's item?**
The query itself: `WHERE id = $1 AND owner_id = $2`. If it isn't yours, no row matches.

**Is `proxy.ts` your security?**
No. It only redirects people who have no cookie. The real checks are the guards and the WHERE clauses.

**Can an admin list or book?**
No. `requireVerified()` sends admins to `/admin`. The person who checks the IDs shouldn't also trade on the site.

**What stops fake ratings?**
Only completed bookings can be reviewed, and a hand-over needs `start_date <= today`. It isn't perfect: two friends can still fake a
rental that starts today (section 16).

### The website

**What stops a double click on Approve?**
The button is switched off while its form is being sent (`useFormStatus`). Even without that, `WHERE status = 'pending'` lets
only the first click work.

**How does a form show its errors?**
`parseForm` checks the form with Zod and returns the errors together with what was typed. `useFormAction` passes them to the form,
and each `<Field>` shows its own error.

**How do the pop-up messages work?**
After an action, the page address ends in something like `?ok=approved`. The page looks up that word in its own list and gives the
matching text to `<FlashToast>`, which shows it and cleans the address. The text itself never comes from the address, so nobody can put
their own message in a link. Form errors come back from the action and are shown by `useFormAction`.

**Where does the number in the menu come from?**
`countPendingForOwner()` for owners and `getAdminCounts()` for admins. It is read on the server, so it updates when a page loads or
after an action, not live.

**How does photo cropping work?**
In the browser. We draw the chosen part of the photo on a `<canvas>`, save that as a JPG, and put it back into the form with
`DataTransfer`. The server didn't need any change for this.

**Then why does the server check the photo again?**
Because someone can skip our browser code. The check in the browser is for convenience, the one on the server is the real one.

**How is the avatar menu made?**
With Base UI's `Menu`, which handles the keyboard and focus for us. Log out is still a normal form that calls `logoutAction`.

### How we worked

**Which AI tools, MCPs and skills did you use?**
Claude Code (also with a free model plugged in), opencode with free models, and the web chats of Claude, ChatGPT, DeepSeek and Kimi. No
MCPs. Two skills for the design work: `break-ui` and `emil-design-eng`.

**How did you check what the AI wrote?**
We read every change and every query, ran tests that are built to fail when something breaks, ran the type check, clicked through the
site on fresh demo data, and did two full demo runs. Section 14.4 has examples of mistakes we caught.

**What are the weaknesses?**
Section 16. Say them before you're asked.
