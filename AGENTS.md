<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
# Rentify: rules for AI coding agents

College DBMS project. Read `docs/requirements.md` (the spec) and `docs/tracker.md`
(the phased task list) before starting any task. Build only what the spec describes.

The developer must be able to explain every line of this project in an oral exam.
Prefer the simple, explainable solution over the clever one. If a task needs a new
concept, say so in your reply rather than burying it in a diff.

## Stack

Next.js 16 (App Router) · TypeScript · PostgreSQL via `pg` · Tailwind + shadcn/ui ·
Zod · bcryptjs · Vitest. Package manager: **pnpm**.

## Commands

    pnpm dev              # dev server
    pnpm test             # Vitest, against the rentify_test database
    pnpm typecheck        # tsc --noEmit
    pnpm lint
    pnpm migrate          # apply db/migrations/*.sql to rentify
    pnpm migrate:test     # same, to rentify_test
    pnpm seed             # load demo data (TRUNCATES everything first)

## Hard rules

1. **No ORM, no query builder.** Raw SQL only. Do not add Prisma, Drizzle, Knex or similar.
2. **Every SQL value is a placeholder** (`$1`, `$2`). Never build SQL by concatenating or
   interpolating user input. Where the SQL *shape* varies (search filters), assemble the
   text from fixed strings and push values into a params array.
3. **SQL lives only in `src/db/queries/`.** If you are writing `SELECT` anywhere else, stop.
4. **Multi-table writes run in one transaction** via `withTransaction(tx => ...)`, and every
   statement inside uses `tx`, not the pool.
5. **Every Server Action starts with a guard and validation**: `requireUser()`,
   `requireVerified()` or `requireRole("admin")`, then a Zod `safeParse` (forms: `parseForm`). `proxy.ts` is an
   optimistic redirect, never the real check.
6. **Ownership goes in the WHERE clause** (`WHERE id = $1 AND owner_id = $2`), so another
   user's row simply does not match.
7. **Status changes name the status they move from**
   (`WHERE id = $1 AND status = ANY($2)`), so out-of-order changes do nothing.
8. `import "server-only"` at the top of everything in `db/`, `services/` and `lib/auth/`.
9. **Write the failing test first** for database and service logic. UI is checked by hand.
10. Do not add dependencies, features or files that the spec does not call for.

## Architecture

    Page / Component → Server Action → Service (only if multi-step) → Query function → PostgreSQL

- Reads: server components call query functions directly. There is no REST layer.
- Writes: forms call Server Actions in an `actions.ts` beside the page.
- Services exist only for flows touching several tables in one transaction
  (`booking-service.ts`, `return-service.ts`, `verification-service.ts`, `item-service.ts`).
- `snake_case` in SQL, aliased to `camelCase` in the query function. Pages never see raw rows.
- PostgreSQL `bigint` ids arrive as **strings**; `numeric` money columns too.

## Testing

Tests run against a separate `rentify_test` database, emptied before each file by
`resetDb()`. Cover: database constraints, transaction behaviour including rollback,
ownership checks, and pure helpers. Do not write UI tests.

A test that cannot fail proves nothing. After writing one, break the thing it covers on
purpose and confirm it goes red.

## Known traps in this project

- **Cache Components must stay off** in `next.config.ts`. Pages read cookies and the
  database on every request; turning it on makes every page a build error.
- **`experimental.serverActions.bodySizeLimit` is set to 8mb** for photo uploads. The
  default is 1 MB and fails with a raw 413.
- **Uploaded files are not served from `public/`.** Files written after a build are not
  picked up. ID documents live in `storage/verification/` (admin-only route) and item
  photos in `storage/items/` (served by `/media/items/<file>`).
- **Parameters do not escape LIKE wildcards.** `%` and `_` must be escaped separately in
  search terms, or searching for `%` matches everything.
- **`ON DELETE RESTRICT` reports `23503` or `23001`** depending on the PostgreSQL version.
- When something behaves impossibly after a rebuild, check for a stale `next start`
  process holding the port before changing any code.

## Working agreement

- Work one tracker task at a time. After finishing: run `pnpm test` and `pnpm typecheck`,
  then tick the task in `docs/tracker.md` and add one line to its Activity log
  (date, task, how it was done).
- Explain what you changed and why in a few sentences. No silent refactors.
- Never commit `.env.local`, `storage/` contents, or anything under `public/uploads/`.

## UI work

Follow `docs/design.md`: page widths, buttons, badges and forms all have one shared version.

The visual layer may change freely. The wiring may not:
- Never rename or remove a form field `name`, a hidden input, or a `<form action={...}>` handler.
  Approve, reject, cancel, hand over, upload and search all depend on exact names
  (`bookingId`, `requestId`, `itemId`, `isActive`, `images`, and the search filter names).
- Never edit `src/db/`, `src/services/`, `src/lib/auth/`, `src/lib/validation/`, or any `actions.ts`.
- Keep every page a server component unless it already has `"use client"`.
- Changing tokens in `globals.css` is the cheapest way to shift the look; prefer that over
  per-component colors. Never hard-code a hex value in a component.