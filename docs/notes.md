# Rentify: Project Notes

Working notes for the team. The detailed, testable spec lives in `requirements.md`. This file explains what we are building, with what, and why.

---

## 1. Overview

**Rentify** is a web application where people can list items they are not using for rent, browse items others have listed, send booking requests, and track rental periods, security deposits and returns.

- **Course context:** DBMS college project, assessed through documentation and a viva.
- **Status:** title accepted.
- **Professor's hints:** think about user flow, security, ratings, verification.
- **Important:** the project is only used during the viva, so we focus on working functionality and a strong database design, not on production extras.

## 2. Goals and scope

**Goals**
1. A complete demo flow: register, verify, list an item, request a booking, approve, hand over, return, settle deposit, review.
2. A well-designed relational database (normalized, constrained, indexed) that we can explain in detail.
3. Security basics done properly: password hashing, sessions, authorization, parameterized SQL.
4. A development process that follows the professor's AI guidelines (spec, tracker, tests, explainable code).

**In scope (MVP):** auth, ID verification, item listing and search, booking lifecycle, simulated security deposits, returns, reviews and ratings, dashboards, a small admin area.

**Out of scope:** real payments, chat, maps, email or SMS, real-time features, mobile app, anything not in `requirements.md`.

## 3. Team and roles

| Who | Responsibility |
|---|---|
| Developer (1 person) | All code: database, backend, UI, tests |
| Teammate 2 | Documentation: proposal, project report |
| Teammate 3 | Documentation: ER diagram, schema documentation, other diagrams |

Everyone must be able to explain the whole project in the viva. The developer walks the other two through each milestone, and the documentation writers draft the "how it works" sections themselves.

## 4. Tech stack

| Area | Choice |
|---|---|
| Framework | Next.js 16 (App Router), TypeScript |
| Styling / UI | Tailwind CSS, shadcn/ui on Base UI, Sonner for pop-up messages |
| Database | PostgreSQL (local) |
| DB access | `pg` (node-postgres), raw SQL with parameters. **No ORM.** |
| Validation | Zod |
| Password hashing | bcrypt via the `bcryptjs` package (pure JavaScript, no native build step) |
| Sessions | `sessions` table, random token (hash stored), httpOnly cookie |
| Testing | Vitest, against a separate `rentify_test` database |

Next.js 16 notes (verify against official docs when coding): `middleware.ts` became `proxy.ts`, and `params`, `cookies()` and `headers()` are async.

## 5. Architecture

Three small layers, each with one job:

```
Page / Component  ->  Server Action  ->  Service (only if multi-step)  ->  Query function  ->  PostgreSQL
 (renders UI)         (validate + auth)   (transactions, business rules)    (one raw SQL statement)
```

- **Reads:** server components call query functions directly. There is no separate REST API.
- **Writes:** forms call Server Actions, which validate input with Zod, check the user, then call a query or a service.
- **Services** exist only for flows that touch several tables in one transaction: approving, cancelling and settling a booking, approving an ID, and saving an item with its photos.
- **All SQL lives in `src/db/queries/`.** Every statement uses `$1, $2` placeholders. This is our SQL injection protection and the answer to "where is your SQL?".
- **Authorization** is checked inside every Server Action and in data-fetching code via `requireUser()` and `requireRole()`. `proxy.ts` only does a quick redirect when there is no session cookie. It is never the real check.

## 6. Folder structure

The `@/` import alias points to `src/`, so `@/db/queries/users` means `src/db/queries/users.ts`.

```
rentify/
├── AGENTS.md                      # short rules for AI tools
├── README.md                      # setup steps: install, create DB, migrate, seed, run
├── package.json  pnpm-lock.yaml
├── tsconfig.json  next.config.ts  eslint.config.mjs
├── components.json                # shadcn configuration
├── vitest.config.mts
├── .env.local                     # real secrets, never committed
├── .env.example                   # same keys, fake values, committed
│
├── docs/
│   ├── requirements.md            # spec (source of truth)
│   ├── tracker.md                 # phased task checklist
│   ├── read.md                    # short viva guide with questions and answers
│   ├── read-details.md            # the same in full: every table, query and problem
│   ├── design.md                  # UI rules
│   └── ...                        # proposal, report, ER diagram (teammates)
│
├── db/
│   ├── migrations/                # 001_init.sql, 002_...  (run in order)
│   └── seed.sql                   # demo data, including the admin user
│
├── scripts/
│   ├── migrate.mjs                # runs new migration files, records them in schema_migrations
│   └── seed.mjs                   # runs db/seed.sql
│
├── public/                        # static files only (placeholder image)
│
├── storage/                       # uploaded files, git-ignored, NOT served from public/
│   ├── items/                     # item photos, served by /media/items/<file>
│   └── verification/              # ID documents, served to admins only
│
├── src/
│   ├── proxy.ts                   # quick redirect when there is no session cookie
│   │
│   ├── app/                       # ROUTES: what the user sees, plus Server Actions
│   │   ├── layout.tsx  page.tsx  globals.css  not-found.tsx  error.tsx
│   │   ├── (auth)/                # route group: no "/auth" in the URL
│   │   │   ├── login/             # page.tsx, actions.ts
│   │   │   └── register/          # page.tsx, actions.ts
│   │   ├── items/
│   │   │   ├── page.tsx           # browse and search
│   │   │   ├── actions.ts         # create, update, deactivate, delete item
│   │   │   ├── new/page.tsx
│   │   │   └── [id]/              # dynamic route: item detail
│   │   │       ├── page.tsx
│   │   │       └── edit/page.tsx
│   │   ├── bookings/              # renter side
│   │   │   ├── page.tsx           # my bookings
│   │   │   ├── actions.ts         # request, cancel
│   │   │   └── [id]/page.tsx      # booking detail, deposit info, review form
│   │   ├── dashboard/             # owner side
│   │   │   ├── page.tsx           # my listings, incoming requests, active rentals
│   │   │   └── actions.ts         # approve, reject, hand over, settle return
│   │   ├── profile/verify/        # submit ID for verification
│   │   └── admin/
│   │       ├── page.tsx           # overview counts
│   │       └── verifications/     # review requests (page.tsx, actions.ts)
│   │
│   ├── components/                # reusable UI pieces, no database code here
│   │   ├── ui/                    # shared pieces: button, card, field, action-button, badge...
│   │   │                          #   (started from shadcn, then changed by us)
│   │   ├── layout/                # navbar, user menu, page, empty state
│   │   ├── auth/                  # login-form, register-form, auth-card
│   │   ├── items/                 # item-card, item-form, item-filters, search-bar
│   │   ├── photos/                # photo-input, photo-editor
│   │   ├── bookings/              # booking-form, booking-row, settle-form, status-badge
│   │   ├── reviews/               # review-form, star-rating
│   │   └── verification/          # verify-form, reject-form
│   │
│   ├── db/                        # the ONLY place SQL lives
│   │   ├── index.ts               # pg Pool, query(), withTransaction()
│   │   ├── errors.ts              # recognise PostgreSQL error codes
│   │   └── queries/               # one file per topic, one function per SQL statement
│   │       ├── users.ts  sessions.ts  login-attempts.ts  verifications.ts  admin.ts
│   │       └── items.ts  bookings.ts  deposits.ts  reviews.ts
│   │
│   ├── services/                  # multi-step business flows that need one transaction
│   │   ├── booking-service.ts     # approve (status + deposit + auto-reject overlaps), cancel
│   │   ├── return-service.ts      # settle return (booking + deposit)
│   │   ├── verification-service.ts # approve an ID (request + user)
│   │   └── item-service.ts        # create or edit an item together with its photos
│   │
│   ├── lib/                       # helpers with no UI and no SQL
│   │   ├── auth/                  # password.ts (bcrypt), session.ts, guards.ts
│   │   ├── validation/            # Zod schemas, plus form.ts (parseForm) and id.ts (the id rule)
│   │   ├── uploads.ts             # file type and size checks, safe file names
│   │   ├── dates.ts               # day counting, price calculation
│   │   └── utils.ts               # cn() helper used by shadcn
│   │
│   └── types/                     # shared TypeScript types (rows, statuses)
│
└── tests/                         # mirrors src/
    ├── helpers/                   # test database reset and factories
    ├── db/                        # query and constraint tests
    ├── services/                  # transaction tests
    └── lib/                       # hashing, validation, date tests
```

**How the pieces connect**

| Folder | Job | May import from |
|---|---|---|
| `app/` | Pages and Server Actions. Validate input, check the user, call queries or services. | `components`, `lib`, `db/queries`, `services` |
| `components/` | Display only. | `lib/utils`, other components, `types` |
| `services/` | Business flows that touch several tables in one transaction. | `db`, `lib`, `types` |
| `db/queries/` | One raw parameterized SQL statement per function. | `db/index.ts`, `types` |
| `lib/` | Pure helpers (hashing, sessions, validation, dates). | `db/queries` (for sessions only), `types` |

Rules of thumb:
- Pages never contain SQL. If you are writing `SELECT` outside `src/db/queries/`, stop.
- `components/` never import from `db/`. Pages fetch data and pass it down as props.
- Add `import "server-only"` at the top of every file in `db/`, `services/` and `lib/auth/`. The build fails if one of them is imported by client code by mistake.
- Server Actions live in an `actions.ts` file (with `"use server"` at the top) next to the pages that use them.

## 7. Key decisions

- Server Actions for writes, server components for reads. No REST layer.
- `snake_case` in SQL, mapped to `camelCase` inside the query functions.
- One `users.role` column (`user` or `admin`). Any user can both rent and list.
- Only **verified** users can list items or request bookings.
- Deposits are **simulated**: tracked in the database only (held, refunded, partially refunded, forfeited).
- Double booking is prevented **by the database** (exclusion constraint), not only by application code.
- Hand-written numbered SQL migrations, no auto-generated tooling.
- Uploads saved under `storage/` (not `public/`, which is not re-read after a build), with paths stored in the database.
- "Overdue" is derived (active booking whose end date has passed), not a stored status.

## 8. Database overview

Tables: `users`, `sessions`, `login_attempts`, `verification_requests`, `categories`, `items`, `item_images`, `bookings`, `deposits`, `reviews`.

DBMS features we will demonstrate:
- Primary and foreign keys with deliberate `ON DELETE` behavior
- `CHECK` constraints (dates, prices, ratings, statuses)
- `UNIQUE` constraints (email, one deposit per booking, one review per reviewer per booking)
- **Exclusion constraint** with `daterange` and `btree_gist` to prevent overlapping approved or active bookings, and a second one so a renter cannot send the same request twice
- **Transactions** for approving a booking and settling a return
- Indexes on foreign keys and search columns
- Views, for example `item_ratings` and `available_items`
- Normalization to 3NF (to be justified in the report)

## 9. Core flows

**Booking lifecycle**

```
pending -> approved -> active -> completed
   |          |
   |          +-> cancelled
   +-> rejected / cancelled
```

**Deposit lifecycle**

```
(created on approval) held -> refunded | partially_refunded | forfeited
```

If a booking is cancelled after approval but before handover, the deposit is refunded in full.

## 10. Security summary

- Passwords hashed with bcrypt (`bcryptjs`), never stored or logged in plain text
- Parameterized queries everywhere (prepared-statement style placeholders)
- Session tokens random, only their hash stored, httpOnly and sameSite cookies, expiry enforced
- Authorization on every action, including "is this my item/booking?" ownership checks
- Zod validation on all input, file upload type and size limits
- Generic login error messages, no user enumeration

## 11. AI workflow (for the viva)

- **Tools:** opencode (free models), Claude, ChatGPT, DeepSeek. Not just web chat pages.
- **Spec-driven:** `requirements.md` is the source of truth. AI works from it.
- **Tracker-driven:** `tracker.md` lists tasks. Read it before starting, update it after finishing.
- **Test-driven where it is cheap:** for database and service logic, write the failing test first, then the code. A Vitest suite (218 tests) covers constraints, transactions and hashing. The UI is checked by clicking through the app.
- **Our own hands too:** AI drafts boilerplate and repetitive code. We read, adapt and rewrite the important parts by hand (queries, transactions, auth). Small blocks of code from other sources get modified to fit and must pass the same rules.
- **Review process:** nothing is accepted without reading the diff, running the tests, and being able to explain every query. Keep a short log of cases where AI got something wrong and we caught it.
- **AI rules (`AGENTS.md`):** SQL only in `src/db/queries/`, always parameterized; no ORM; Zod plus auth guard at the start of every action; transactions for multi-table writes; test first; no features or dependencies outside the spec; update the tracker.
- **MCPs:** none for now, to keep things simple. Skill files to add as needed: `raw-sql-conventions`, `tdd-workflow`, `security-checklist`, `ui-conventions`, `tracker-update`.

## 12. Timeline (2 to 4 weeks)

1. **Week 1:** requirements, ER diagram, schema, project setup, auth
2. **Week 2:** items, search, booking request and approval
3. **Week 3:** deposits, returns, reviews, verification, admin
4. **Week 4:** polish, test gaps, documentation, viva rehearsal

## 13. Viva preparation checklist

- [ ] Each member can explain the ER diagram and why the tables are normalized
- [ ] Each member can explain how double booking is prevented
- [ ] Each member can explain password hashing and sessions
- [ ] Each member can explain how SQL injection is prevented, and show the code
- [ ] Each member can walk through the transaction that settles a return
- [ ] Each member has read how we used AI (`read-details.md` section 14): tools, flow, review process, examples of AI mistakes caught
- [ ] Seed data loads a clean demo in one command