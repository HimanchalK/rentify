# Rentify: Project Tracker

Phased plan from installing tools to the final polished product. Requirement IDs refer to `requirements.md`.

**Rules for the developer and for AI tools**
1. Read this file and `requirements.md` before starting any task.
2. Work on one phase at a time, in order. Do not start a phase until the previous "Done when" is met.
3. After finishing a task, tick it `[x]` and add one line to the Activity log (date, task, how it was done: AI draft, hand-written or mixed).
4. Do not add features that are not in `requirements.md`. If something is missing, update the spec first.
5. Every feature phase follows the same loop: failing test (for database and service logic), query function, Server Action, page, click-through, tick.

**Legend:** `[ ]` to do, `[x]` done, `P0/P1/P2` priority from the spec.

**Timeline (4 weeks):** Week 1 = Phases 0 to 3. Week 2 = Phases 4 to 5 and start of 6. Week 3 = Phases 6 to 8. Week 4 = Phases 9 to 10.

---

## Phase 0: Tools and environment (Day 1)

Goal: everything needed is installed and working.

- [x] Install PostgreSQL and `postgresql-contrib`, confirm the service is running
- [x] Create database user `rentify`, databases `rentify` and `rentify_test`
- [x] Confirm `psql -h localhost -U rentify -d rentify` connects
- [x] Install DBeaver (or pgAdmin) and connect it to both databases
- [x] Install Node.js (a version supported by Next.js 16, check the official docs) and a package manager
- [ ] Install Git, create the repository, share it with the team
- [ ] Install VS Code (or preferred editor)
- [ ] Install and test opencode, and sign in to the other AI tools (Claude, ChatGPT, DeepSeek)

**Done when:** you can run a query from `psql` and from DBeaver, and `node -v` and `git --version` work.

## Phase 1: Project setup and AI configuration (Day 1 to 2)

Goal: an empty but fully wired project.

- [x] Create the Next.js 16 app (TypeScript, Tailwind, App Router)
- [x] Install packages: `pg`, `zod`, `bcryptjs`, `vitest`, `server-only`
- [x] Initialize shadcn/ui and add the first components (button, input, card, form pieces)
- [x] Create the folder structure from `notes.md` (db, scripts, src/db, src/services, src/lib, tests, docs)
- [x] Add `.env.local` and `.env.example` with `DATABASE_URL` (and a test database URL)
- [x] Write `src/db/index.ts`: shared `pg` Pool, `query` helper, `withTransaction` helper
- [x] Write `scripts/migrate.mjs` (plain JavaScript, run with `node`; runs `db/migrations/*.sql` in order, records them in `schema_migrations`)
- [x] Configure Vitest and a test setup that resets `rentify_test`
- [x] Create `AGENTS.md` (short rules), `docs/requirements.md` and this tracker (AI usage is in `docs/read-details.md` section 14)
- [x] Write one passing test that connects to the test database

**Done when:** `pnpm dev` shows the starter page, `pnpm test` passes the connection test, and the migrate script runs with zero migrations.

## Phase 2: Database design and schema (Day 2 to 4)

Goal: the complete schema exists, is documented, and matches the ER diagram.

- [ ] Teammates: draft the ER diagram from `requirements.md` section 5
- [x] Write `001_init.sql`: tables, primary and foreign keys, `ON DELETE` choices, CHECK and UNIQUE constraints
- [x] Add the `btree_gist` extension and the exclusion constraint on bookings (BR-6)
- [x] Add indexes and the views `item_ratings` and `available_items`
- [ ] Run the migration and inspect the result in DBeaver
- [ ] Compare the DBeaver ER view with the team's diagram and fix any mismatch
- [x] Write `db/seed.sql` with the demo data listed in the spec section 8
- [x] Write database tests: overlapping approved bookings are rejected, bad ratings and dates are rejected, duplicate emails are rejected

**Done when:** migrate and seed run on a fresh database in one go, the constraint tests pass, and the ER diagram matches the schema.

## Phase 3: Authentication (Day 4 to 7)

Spec: AUTH-1, AUTH-2, AUTH-3 (all P0).

- [x] Password hashing and verifying functions, with tests
- [x] User and session query functions, with tests
- [x] Session create, read, delete and expiry logic, with tests
- [x] `requireUser()` and `requireRole()` guards
- [x] Register page and Server Action (Zod validation, duplicate email handling)
- [x] Login and logout pages and actions (generic error message)
- [x] `proxy.ts` redirect for private routes
- [x] Basic layout with navbar showing the logged-in state

**Done when:** you can register, log in, log out and be blocked from private pages, all through the browser.

## Phase 4: Verification and admin (Week 2)

Spec: VER-1, VER-2, VER-3 (P0).

- [x] Verification request queries and tests
- [x] Upload helper (type and size checks, generated file names)
- [x] "Verify my account" page and action
- [x] Admin verification list page with approve and reject (transaction on approve)
- [x] `requireVerified()` guard used by list and book actions
- [x] Message and link for unverified users who try to list or book

**Done when:** a new user submits an ID, the seeded admin approves it, and the user can now list and book. Non-admins cannot reach the admin page.

## Phase 5: Items and search (Week 2)

Spec: ITEM-1, ITEM-2, ITEM-3, SEARCH-1 (P0).

- [x] Item and image query functions, with tests
- [x] Create item page and action (with image upload)
- [x] Edit and deactivate item (owner only), delete blocked by BR-15
- [x] Browse page with pagination
- [x] Filters: keyword, category, price range, city
- [x] Date-availability filter (excludes items with overlapping approved or active bookings)
- [x] Item detail page (owner info, rating placeholder, booking form placeholder)

**Done when:** you can list items, edit them, and find them using every filter.

## Phase 6: Bookings (Week 2 to 3)

Spec: BOOK-1 to BOOK-5 (P0).

- [x] Booking query functions, with tests
- [x] Request booking: validation (BR-2, BR-3), price calculation (BR-4)
- [x] `booking-service`: approve in one transaction (status, deposit created, overlapping pending auto-rejected)
- [x] Reject, cancel (with deposit refund when approved), hand over
- [x] Friendly error for exclusion-constraint conflicts
- [x] "My bookings" page for renters
- [x] Incoming requests list for owners
- [x] Tests for every status transition in BR-9, including invalid ones

**Done when:** the full flow request, approve, hand over works in the browser, and double booking is impossible.

## Phase 7: Deposits and returns (Week 3)

Spec: RET-1 (P0), RET-2 (P1).

- [x] Deposit query functions, with tests
- [x] `return-service`: settle return in one transaction (booking completed, deposit final status, refund amount and reason)
- [x] Settle return page and action (condition note, refund amount, reason rule BR-12)
- [x] Test the rollback case: a failure mid-way changes nothing
- [x] Show deposit status and refunded amount on booking detail (RET-2)

**Done when:** you can hand over, return, and settle with full, partial and zero refund, and each result is stored correctly.

## Phase 8: Reviews, ratings and dashboards (Week 3)

Spec: REV-1, REV-2, DASH-1 (P0), DASH-2, ADM-1 (P1).

- [x] Review query functions, with tests (BR-13, one review per person per booking)
- [x] Review form after completed bookings
- [x] Ratings on item pages and user profiles (using the `item_ratings` view)
- [x] Owner dashboard: my listings, incoming requests by status, active rentals with overdue highlighting
- [x] Dashboard summary numbers (P1)
- [x] Admin overview counts (P1)

**Done when:** the entire demo flow from the notes works end to end, from registration to review, with correct ratings.

## Phase 9: Polish and hardening (Week 4)

Goal: make it look finished and make sure nothing breaks in front of the examiner.

- [x] Consistent layout, spacing, colors and shadcn component usage on every page
- [x] Empty states ("No items yet", "No reviews yet"), loading states, clear error messages
- [ ] Mobile-friendly check (optional) and laptop-screen check (required)
- [x] Security pass: scan the code for string-built SQL, check every action for auth and ownership, check upload limits
- [x] Fill test gaps listed in the spec section 7
- [x] Overdue report for admin (P2), only if time remains
- [x] Reseed a clean database and run through the full demo script twice
- [x] Remove unused code and files, check `.env` is not committed
- [x] Add a README with setup steps (install, create DB, migrate, seed, run)

**Done when:** a fresh clone can be set up from the README and the demo runs without surprises.

## Phase 10: Documentation and viva preparation (Week 4, parallel with Phase 9)

- [ ] Final ER diagram, relational schema, and normalization explanation (teammates)
- [ ] Project proposal and project report (teammates)
- [ ] Screenshots of the working app for the report
- [ ] AI usage (`read-details.md` section 14) checked by everyone: tools, skills, workflow, review method, AI mistakes we caught
- [ ] Each member rehearses the checklist in `notes.md` section 13
- [ ] The developer walks the other two through: schema, booking transaction, return settlement, auth and sessions, SQL injection protection
- [ ] Rehearse the live demo with a time limit

**Done when:** each member can explain any part of the project without notes.

---

## Parallel docs track (teammates)

| When | Deliverable |
|---|---|
| End of Week 1 | ER diagram draft, then final once `001_init.sql` is done |
| Week 2 | Proposal, relational schema, normalization |
| Week 3 | Report chapters: design, implementation, security |
| Week 4 | Screenshots, final report, viva Q&A practice |

## If time runs short: cut list (in this order)

1. P2 items (admin overdue report)
2. P1 items (dashboard totals, admin overview)
3. Date-availability filter in search
4. Multiple images per item (keep one)
5. Mobile polish

Never cut: auth, verification, items, bookings with the exclusion constraint, deposits and returns, reviews, tests for the transactions.

## Activity log

| Date | Phase | Task | How (AI / hand / mixed) |
|---|---|---|---|
| 2026-10-31 | Planning | Wrote `notes.md`, `requirements.md`, `tracker.md` | AI draft, reviewed by developer |
| 2026-11-19 | 6 | Bookings: queries, booking-service (approve/reject/cancel/hand over), My bookings and owner dashboard; tested in browser | AI draft, reviewed by developer |
| 2026-11-19 | 6 | Fixes: ownership moved into UPDATE WHERE clauses, deposit amount copied in SQL (no SQL in service), `todayISO()` uses local date (new TZ test); added `pnpm typecheck` | AI draft (Claude Code), reviewed by developer |
| 2026-11-19 | 1-5 | Checked Phases 1 to 5 against the code and tests and ticked them; left unticked: `ai-usage.md` (missing), ER diagram and DBeaver checks (manual, teammates) | AI check (Claude Code), reviewed by developer |
| 2026-11-19 | 7 | Deposits and returns: `return-service` settles a return in one transaction (booking completed + deposit final status via SQL CASE, BR-12 enforced by CHECK constraints, rollback tested); settle form on dashboard; booking detail page (RET-2) | AI draft (Claude Code), reviewed by developer |
| 2026-11-19 | 8 | Reviews (BR-13 checked inside one INSERT ... SELECT), ratings on item page incl. owner rating (BR-14), review form on booking detail, dashboard totals and listings, admin overview | AI draft (Claude Code), reviewed by developer |
| 2026-11-19 | 9 | Security pass (no string-built SQL, every action guarded, uploads limited), BR-2 moved into createBooking, login/guard tests, admin overdue report, home page, error/404 pages, unused files removed, README; mobile-width overflow check done | AI draft (Claude Code), reviewed by developer |
| 2026-11-19 | 9 | Full demo run twice on a fresh seed (register, verify, admin approve, list with photo, request, approve, hand over, partial refund settle, both reviews, admin overview); fixed US-style timestamps on verification pages found in run 1 | AI-driven browser run (Claude Code), reviewed by developer |
| 2026-11-19 | 9 | Seed items now have real photos (Wikimedia Commons, credits in db/seed-files/items/CREDITS.md), copied to storage/items by pnpm seed; drill title made generic | AI draft (Claude Code), reviewed by developer |
| 2026-12-22 | 9 | Fixed duplicate-key error when uploading photos while editing an item: new photos now replace the old ones, text and photos saved in one transaction (`item-service`), old files deleted after commit; 4 tests | AI draft (Claude Code), to be reviewed by developer |
| 2026-12-22 | 9 | Creating an item and its photos now runs in one transaction (`createItemWithImages` in `item-service`), so a failed photo insert no longer leaves a listing without photos; 2 tests | AI draft (Claude Code), to be reviewed by developer |
| 2026-12-22 | 9 | Deleting an item no longer counts bookings first (a booking could arrive in between); the foreign key refuses the delete and `isDeleteBlocked` turns that into the friendly message | AI draft (Claude Code), to be reviewed by developer |
| 2026-12-22 | 9 | UI revamp: working dark theme, shared page/alert/badge components, navbar count badges (`countPendingForOwner`, 1 test), full-width settle and review forms, sticky booking box; rules in `docs/design.md`; checked on phone and desktop in both themes | AI draft (Claude Code), to be reviewed by developer |
| 2026-12-22 | 9 | Avatar menu for users and admins (Base UI Menu), loading spinner on every action button (`useFormStatus`), entrance and feedback animations that respect reduced motion | AI draft (Claude Code), to be reviewed by developer |
| 2026-12-22 | 9 | Photo upload: preview, crop, zoom, rotate and shrinking in the browser (`<canvas>`), server code unchanged; item page shows whole photos instead of cutting tall ones; 8 tests for the crop maths | AI draft (Claude Code), to be reviewed by developer |
| 2026-12-22 | 9 | Admins can no longer list or book: role check in `requireVerified`, list and request buttons hidden for them; 1 test calling both actions as an admin | AI draft (Claude Code), to be reviewed by developer |
| 2026-12-22 | 9 | Result messages and general form errors are now toasts (Sonner, new dependency requested by the developer); lasting notices and field errors stay on the page | AI draft (Claude Code), to be reviewed by developer |
| 2026-12-22 | 9 | New look: blue, category tiles with product pictures, search by dates that carry over to the booking form, "No photo yet" fallback, dashboard starts with what needs the owner; one new read-only query `listCategoriesWithItems`; 5 tests; three demo photos replaced | AI draft (Claude Code), to be reviewed by developer |
| 2026-12-22 | 9 | Search by dates hides overdue items until the return is settled (one extra condition in `searchItems`); 2 tests | AI draft (Claude Code), to be reviewed by developer |
| 2026-12-22 | 9 | Less code, same behaviour (branch `refactor/reduce-code`): removed Hugeicons and class-variance-authority, and the unused sidebar, chart and mono-font settings; button classes compared before and after | AI draft (Claude Code), to be reviewed by developer |
| 2026-12-22 | 9 | Less code, part 2 (same branch): removed unused packages, fields and queries; merged repeated code into `Field`, `useFormAction`, `ActionButton`, `AuthCard`, `parseForm`, shared upload functions, one id rule and one error-code check. Checked by comparing 264 page loads and the main forms with the old version | AI draft (Claude Code), to be reviewed by developer |
| 2026-12-22 | 9 | Docs brought up to date with the refactor: shared pieces table, `parseForm`, `id.ts`, upload functions, test counts, folder trees | AI draft (Claude Code), to be reviewed by developer |
| 2026-12-22 | 9 | `.env.example` is now committed (placeholder password), so a fresh clone has it; README step 3 uses it | AI draft (Claude Code), to be reviewed by developer |
| 2026-12-22 | 9 | Next.js 16.4.3 to 16.5.3 for security fixes (branch `upgrade/next-security`), no app code changed. Checked by running the old and new versions side by side on the test database: page loads and forms gave the same results | AI draft (Claude Code), to be reviewed by developer |
| 2026-12-22 | 9 | Vite 8.3.6 to 8.4.5 (security fix, used only by the tests); `agentUpgrade: false` in `next.config.ts` so `pnpm dev` does not add its upgrade note to AGENTS.md | AI draft (Claude Code), to be reviewed by developer |
| 2026-12-23 | 9 | Project review 1, time zone: `todayISO()`, `daysFromToday()` and `formatDateTime()` always use `Asia/Kathmandu` instead of the server's clock; test runs with the server set to UTC, New York and Kathmandu | AI draft (Claude Code), to be reviewed by developer |
| 2026-12-23 | 9 | Project review 1, B1: deposit stored on the booking at request time (migration 002) and copied from there on approval; 1 test | Mixed: migration and first query by developer, rest AI (Claude Code), to be reviewed by developer |
| 2026-12-23 | 9 | Project review 1, B2: hand-over only from the start date on (own query `handOverAsOwner`), button replaced by "Hand over from ..." until then; 1 test, older tests now use bookings that start today | AI draft (Claude Code), to be reviewed by developer |
| 2026-12-23 | 9 | Project review 1, B3: requests whose start date has passed cannot be approved and show as "Expired" under past bookings (new BR-17, worked out like overdue); `changeStatusAsOwner` split into `approveAsOwner` and `rejectAsOwner`; 4 tests | AI draft (Claude Code), to be reviewed by developer |
| 2026-12-23 | 9 | Project review 1, B4: `approveBooking` locks the item first (`SELECT ... FOR UPDATE`), so two approvals at once no longer deadlock; 1 test that failed with "deadlock detected" before | AI draft (Claude Code), to be reviewed by developer |
| 2026-12-23 | 9 | Project review 1, B5: real calendar dates (also in the search link, which had the same crash), at most 90 days, price Rs 1 to 1,000,000, 2 decimals; 5 tests | AI draft (Claude Code), to be reviewed by developer |
| 2026-12-23 | 9 | Project review 1, B6: second exclusion constraint (migration 003, new BR-18) refuses overlapping pending requests from the same renter for the same item; 1 test | AI draft (Claude Code), to be reviewed by developer |
| 2026-12-23 | 9 | Project review 1, U1: booking page shows the other side's phone and email while approved or active (new BR-19, decided inside the SQL); 1 test | AI draft (Claude Code), to be reviewed by developer |
| 2026-12-23 | 9 | Project review 1, S1: 5 wrong passwords lock an email for 15 minutes (`login_attempts`, migration 004); same for unknown emails; 4 tests | AI draft (Claude Code), to be reviewed by developer |
| 2026-12-23 | 9 | Project review 1, small ones: pages say the deposit is paid to the owner, agreed deposit shown while pending, settle error next to the refund field, `shadcn` moved to devDependencies, GitHub Actions runs lint, types and tests on every push | AI draft (Claude Code), to be reviewed by developer |
| 2026-12-23 | 9 | `docs/read.md` rewritten as a short viva guide (numbers, Q&A, practice queries, all run on a seeded database); the full text moved to `docs/read-details.md`, with lines that were outdated after project review 1 corrected | AI draft (Claude Code), to be reviewed by developer |
| 2026-12-23 | 9 | `docs/read.md` reworded as an FAQ in everyday language, with a word list, for teammates who do not code; question section of `docs/read-details.md` reworded the same way | AI draft (Claude Code), to be reviewed by developer |
| 2026-12-24 | 10 | Checked the docs and ER diagram against the real database: diagram matches; corrected the table list, constraints, indexes, test count and `ai-usage.md` mentions | AI draft (Claude Code), to be reviewed by developer |
