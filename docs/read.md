# Rentify: viva cheat guide

For the three of us. Takes 10 to 15 minutes. Read it once, then cover the answers and quiz each other.
Want more on something? Same topics, full detail: [`read-details.md`](read-details.md) (§ = section there).

**If you only have 3 minutes:** read parts 1, 2 and 5.

## 1. The project in 30 seconds

People rent out things they rarely use (drill, camera, tent). Renter asks for dates → owner approves →
hands it over → gets it back → settles the deposit → both rate each other. An admin checks IDs first.

It's a **DBMS project**, so the database does the serious work: it refuses double bookings, wrong refunds
and duplicate reviews *by itself*, even if our code has a bug. All SQL is hand-written, **no ORM**.

**Stack:** Next.js + TypeScript, PostgreSQL through the `pg` driver, Zod (checks forms), bcryptjs, Vitest.

**Path of every write:** form → Server Action (who are you? is the input OK?) → service (only if several
tables change) → query function in `src/db/queries/` → PostgreSQL.

## 2. Numbers to remember

Paths start in `src/`.

| What | Value | Where |
|---|---|---|
| Session lasts | **7 days** from login, not extended by use | `lib/auth/tokens.ts` |
| Wrong passwords before the lock | **5** | `db/queries/login-attempts.ts` |
| Lock lasts | **15 minutes** from the last counted wrong try | same |
| Password length | 8 characters to 72 bytes | `lib/validation/auth.ts` |
| bcrypt cost | 10 (2¹⁰ = 1024 rounds) | `lib/auth/password.ts` |
| Session token | 32 random bytes, stored as a SHA-256 hash | `lib/auth/tokens.ts` |
| Longest booking | **90 days**, both ends count | `lib/validation/booking.ts` |
| Price per day | Rs 1 to 1,000,000, max 2 decimals | `lib/validation/item.ts` |
| Money column | `numeric(10,2)`, up to 99,999,999.99 | migrations |
| Rating | 1 to 5, one review per person per booking | `reviews` |
| Photos | up to 4 per item, 5 MB each, JPG or PNG | `lib/uploads.ts` |
| Items per page | 9 | `db/queries/items.ts` |
| Tables | **10**, plus `schema_migrations` for bookkeeping | migrations |
| Constraints | 12 foreign keys, 23 CHECKs, 2 exclusion | migrations |
| Views / tests | 2 / 218 | |

## 3. The tables

| Table | One row is | Worth knowing |
|---|---|---|
| `users` | an account | email unique **ignoring case**; `role`, `is_verified` |
| `sessions` | one logged-in browser | only the token's hash; has `expires_at` |
| `login_attempts` | wrong passwords for one email | key is the email, no foreign key on purpose |
| `verification_requests` | one submitted ID | only one *pending* per user |
| `categories` | Tools, Cameras... | |
| `items` | a listing | price > 0, deposit ≥ 0, `is_active` |
| `item_images` | one photo | position unique per item |
| `bookings` | a request or rental | **the star**: dates, frozen price and deposit, status |
| `deposits` | the deposit of one booking | `UNIQUE (booking_id)` makes it one-to-one |
| `reviews` | one rating | can't review yourself |

**Relationships:** user 1:N items, item 1:N bookings, user 1:N bookings (as renter), booking 1:0..1
deposit, booking 1:0..2 reviews. So `bookings` is the many-to-many link between users and items.

**Views** (a saved SELECT, stores no data): `item_ratings` = average rating per item, used on the pages.
`available_items` = active items; we made it for the spec but the app doesn't use it. Just say so.

**When something is deleted:**
- `CASCADE` (goes too): sessions, ID requests, photos, deposits, reviews of a booking
- `RESTRICT` (refused): users with items or bookings, items with bookings, categories with items
- `SET NULL`: the admin on an ID request, so the decision survives

## 4. Status flow

```
pending ──> approved ──> active ──> completed
   │            │
   │            └──> cancelled   (deposit refunded in full)
   └──> rejected or cancelled

deposit: held ──> refunded | partially_refunded | forfeited
```

**Overdue** (active, end date passed) and **expired** (pending, start date passed) are *not* stored.
We work them out from the dates, so they're never out of date and no nightly job is needed.

## 5. The five things they will ask about

**1. No double booking** (`001_init.sql`)
```sql
CONSTRAINT bookings_no_overlap EXCLUDE USING gist (
  item_id WITH =,
  daterange(start_date, end_date, '[]') WITH &&
) WHERE (status IN ('approved', 'active'))
```
"No two rows with the **same item** and **overlapping dates**, counting only approved or active ones."
`'[]'` = both ends included. `&&` = overlaps. `btree_gist` is the extension that lets a GiST index also
handle plain `=` on `item_id`.

**2. The approve transaction** (`approveBooking` in `services/booking-service.ts`). All or nothing:
1. lock the item (`SELECT ... FOR UPDATE`)
2. booking → `approved` (only if you own it, it's pending, and it hasn't expired)
3. create the deposit from the amount saved on the booking
4. reject other pending requests that overlap

**3. Ownership in the WHERE clause.** `UPDATE items ... WHERE id = $1 AND owner_id = $2`. Not yours?
No row matches and nothing happens. No separate check to forget.

**4. SQL injection.** We write `$1, $2` and send the values separately, so the database never reads them
as SQL. Typing `' OR '1'='1` just searches for a weird email.

**5. Normalization: 3NF.** Every fact is stored once. Category names live in `categories`, photos are rows
and not `image1, image2`, owner names are joined from `users`.

---

## 6. Quick facts Q&A

**Login and sessions**
- **How long does a session last?** 7 days from login. Using the site doesn't extend it.
- **What happens after 7 days?** The query has `expires_at > now()`, so no row comes back and you're logged out. The old row stays; we don't clean up.
- **Can I log in on two devices?** Yes, one `sessions` row each. Logging out removes only that one.
- **How many wrong passwords?** 5, then 15 minutes locked. While locked even the right password is refused.
- **When does the count reset?** After a successful login, or after 15 quiet minutes.
- **What's in the cookie?** A random token. The database only has its hash.
- **What do httpOnly and sameSite do?** httpOnly: JavaScript can't read the cookie. sameSite=lax: other sites can't send forms with it.
- **What does a bcrypt hash contain?** Version, cost, salt and the hash, in one string.

**Bookings and money**
- **Do both dates count?** Yes. 1 to 3 Dec is 3 days. So 1–3 and 3–5 clash, 1–3 and 4–6 don't.
- **How is the price calculated?** Days × price per day, saved when the renter asks.
- **When is the deposit row created?** On approval, as `held`. Pending bookings have none.
- **Does Rentify take money?** No. The renter pays the owner at hand-over, we only keep the record.
- **Who can cancel?** Renter: pending or approved. Owner: approved only. Nobody once it's active.
- **Can the owner hand over early?** No, only from the start date.
- **Who sees phone and email?** Only the renter and owner of that booking, only while approved or active.
- **Can an admin book?** No. The person checking IDs shouldn't also trade.

**Database**
- **Which indexes did you make?** On foreign keys, plus city, price and booking status for searching. Primary keys and UNIQUE get one automatically.
- **Which isolation level?** READ COMMITTED, PostgreSQL's default.
- **What are the error codes?** 23505 unique, 23514 check, 23503 or 23001 delete refused, 23P01 exclusion, 40P01 deadlock.
- **How are ids made?** `GENERATED ALWAYS AS IDENTITY`, the modern `SERIAL`.
- **How do you change a table later?** A new numbered file in `db/migrations/`. Never edit an old one, it already ran.

## 7. The "why" questions

**Design**
- **Why PostgreSQL and not MySQL?** Date ranges and exclusion constraints. MySQL has no exclusion constraints, so double booking would need extra code.
- **Why store price and deposit on the booking? Isn't it redundant?** No, it's a different fact. The item says what the owner asks *today*, the booking says what the renter *agreed to*. Before our fix, the owner could raise the deposit after the request.
- **Then what about `is_verified`?** That one *is* controlled redundancy. We could look it up in the requests, but we check it all the time. It changes in the same transaction as the approval.
- **Why is `reviewee_id` stored?** So "all ratings of this user" is one simple query. The database fills it in, so it can't be faked.
- **Why is `deposits` its own table?** Not every booking has one, and it has its own status, amounts and rules.
- **Why `numeric` and not `float`?** Floats can't store 0.1 exactly. Money must be exact.
- **Why `date` and not a timestamp?** A rental is about days. No time, no time zone trouble.
- **Why text + CHECK and not ENUM?** Same protection, easier to change later.
- **Why does `login_attempts` not link to `users`?** Emails without an account must lock the same way. Otherwise the lock tells attackers who has an account.

**Constraints and concurrency**
- **Why not just check for a clash in code?** Two requests can both check, both see "free", and both save. The constraint can't be fooled like that.
- **Why not UNIQUE or CHECK for overlaps?** UNIQUE only finds *equal* values. CHECK sees one row. Overlap compares two rows.
- **Why may pending requests overlap?** Asking doesn't reserve anything. Only approval does.
- **Why a second exclusion constraint?** So the *same renter* can't send the same request five times. Different renters still can.
- **Why `FOR UPDATE`?** Two overlapping approvals at once each held their own row and waited for the other: a deadlock. Now both need the item first, so one waits.
- **Would removing the lock allow double booking?** No! The constraint still stops it. You'd only get the deadlock error back.
- **Why does the UPDATE say `status = 'pending'`?** So a second click finds nothing to change.

**Security**
- **Why bcrypt and not SHA-256 for passwords?** SHA-256 is fast, which helps attackers guess. bcrypt is slow on purpose and salted.
- **Then why SHA-256 for session tokens?** The token is already 256 random bits. Nobody can guess it, so slow isn't needed.
- **Why hash tokens at all?** If the database leaks, nobody can log in with a hash.
- **Why sessions in the database and not JWT?** Logout really works: delete the row and it's over.
- **Why the same message for wrong email and wrong password?** So nobody can find out which emails exist. We even run bcrypt for unknown emails so the timing matches.
- **Why "404" and not "forbidden"?** "Forbidden" would confirm that the page exists.
- **Is `proxy.ts` the security?** No, it's only a quick redirect. The real checks are the guards and the WHERE clauses.
- **Why 90 days *and* a price cap?** 1,000,000 × 90 = 90 million, which fits `numeric(10,2)`. With only one of them the total could overflow.

## 8. "What if..." questions

- **...step 3 of approving fails?** ROLLBACK. The booking is still pending, as if nothing happened.
- **...the refund is bigger than the deposit?** A CHECK refuses it (23514), everything rolls back, and the booking stays active.
- **...the owner keeps money without a reason?** Same, `deposits_reason_required` refuses.
- **...I change the id in the request to someone else's item?** `owner_id` doesn't match, 0 rows changed.
- **...I delete an item with bookings?** RESTRICT refuses. Deactivate it instead, history stays.
- **...someone searches for `%`?** We escape it. Otherwise it means "anything" and matches every item.
- **...the server runs in another time zone?** "Today" is always Nepal's date (`todayISO()`).
- **...two admins approve the same ID?** The first wins. The second finds it's not pending any more.
- **...an owner deactivates an item with bookings?** It's hidden from search. Existing bookings go on.

## 9. "Write a query" practice

Try each one before looking. All of them run on our database.

```sql
-- Items that were never booked (LEFT JOIN + IS NULL)
SELECT i.title FROM items i LEFT JOIN bookings b ON b.item_id = i.id WHERE b.id IS NULL;

-- Income per owner from finished rentals (JOIN + GROUP BY)
SELECT u.full_name, sum(b.total_price) AS income
FROM bookings b JOIN items i ON i.id = b.item_id JOIN users u ON u.id = i.owner_id
WHERE b.status = 'completed' GROUP BY u.id ORDER BY income DESC;

-- Categories with more than one item (HAVING filters groups, WHERE filters rows)
SELECT c.name, count(*) FROM categories c JOIN items i ON i.category_id = c.id
GROUP BY c.id HAVING count(*) > 1;

-- Items more expensive than the average (subquery)
SELECT title, price_per_day FROM items WHERE price_per_day > (SELECT avg(price_per_day) FROM items);

-- Overdue rentals right now
SELECT id, end_date FROM bookings WHERE status = 'active' AND end_date < current_date;
```

**See the constraint say no** (right after `pnpm seed`). `ROLLBACK` cleans up:
```sql
BEGIN;
INSERT INTO bookings (item_id, renter_id, start_date, end_date, total_price, security_deposit, status)
VALUES (7, 4, current_date + 4, current_date + 6, 1800, 5000, 'approved');
-- ERROR: conflicting key value violates exclusion constraint "bookings_no_overlap"
ROLLBACK;
```

**Small changes they may ask for live:**

| Change | Where |
|---|---|
| Lock after 3 tries, not 5 | `isLoginLocked` in `db/queries/login-attempts.ts` |
| Longest booking 30 days | `MAX_BOOKING_DAYS` in `lib/validation/booking.ts` |
| Session of 1 day | `SESSION_DURATION_MS` in `lib/auth/tokens.ts` |
| Show 12 items per page | `PAGE_SIZE` in `db/queries/items.ts` |
| New column or rule in a table | new file `db/migrations/005_....sql`, then `pnpm migrate` and `pnpm migrate:test` |

After any change run `pnpm test`. Some tests check the old number, so a red test there is expected. Say that.

## 10. Weak spots. Say them before they do

- Two friends can still fake a rental that **starts today** and rate each other 5 stars.
- The renter can't mark an item as returned or argue about a deduction. If the owner never settles, the deposit stays `held`.
- The login lock is per email, so someone can lock *you* out on purpose. Limiting by IP too would help.
- Old sessions and old ID photos are never deleted. No password reset or email verification.
- The order of statuses is enforced by our UPDATEs, not by a trigger. Someone with direct SQL access could skip a step.

## 11. About AI (they will ask)

Be honest: Claude Code wrote most of the drafts, working from our spec and rules file (`AGENTS.md`).
Himanchal reviewed and tested them, and the tracker says so. One mistake we caught: ownership was a separate
check instead of being in the WHERE clause. More examples and the tools we used: §14.

**Don't know an answer?** Say "I'm not sure, let me check the code" and open the right file. The "Where"
column in part 2 helps. That's much better than guessing.
