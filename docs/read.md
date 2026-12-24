# Rentify: viva guide

For the three of us, coders and non-coders. It takes about 20 minutes. Read it once, then ask each other
the questions and answer in your own words. You don't need to memorise sentences, just understand the idea.

- **In a hurry?** Read parts 1, 2, 3 and 6.
- **Want more on a topic?** [`read-details.md`](read-details.md) has the same topics in full.

## 1. What is Rentify?

Most of us own things we use twice a year: a drill, a camera, a tent. Rentify lets people rent those out for
a few days.

A typical rental goes like this. Sita wants Aarav's drill, so Sita asks for some dates. Aarav **approves**,
they meet, and Aarav **hands it over**. Later Sita brings it back, Aarav checks it and **settles the
deposit** (gives back all of it, or keeps some if something is broken). Then both **rate each other**.
Before anyone can rent or list, an admin checks their ID.

This is a **database project**, so the most important part is not the website but the database behind it.
We taught the database our rules. It refuses a double booking, a wrong refund or a second review *by itself*,
even if our website had a bug.

**What we built it with:**
- **PostgreSQL**: the database, where everything is stored
- **Next.js and TypeScript**: the website and the code behind it
- **`pg`**: the small library that carries our SQL to the database
- **Zod**: checks that forms are filled in properly
- **bcryptjs**: scrambles passwords
- **Vitest**: runs our automatic tests

We wrote all SQL by hand. We did not use an **ORM** (a tool that writes the SQL for you), because the
professor asked for that, and because this way we can explain every query.

**What happens when you press a button?** The form goes to the server. The server first asks "who are you?"
and "is this filled in correctly?". Then it runs our SQL, and the database has the final say. All SQL is in one
folder, `src/db/queries/`, so you always know where to look.

## 2. Words you need to know

| Word | In plain English |
|---|---|
| **Table, row, column** | Like a spreadsheet: `users` is a sheet, each person is a row, "email" is a column |
| **Primary key** | The number that identifies one row, like a roll number |
| **Foreign key** | A link to a row in another table. A booking stores *which* item it is for |
| **Constraint** | A rule the database checks every time. Break it and the change is refused |
| **Transaction** | Several steps that count as one: all of them happen, or none |
| **Rollback** | Undoing everything in a transaction because one step failed |
| **Index** | Like the index of a book: finds rows fast without reading everything |
| **View** | A saved question to the database. It stores no data itself |
| **Hash** | A one-way scramble. You can't turn it back into the original |
| **Session** | The server's note that says "this browser is logged in as Sita" |
| **Migration** | A numbered SQL file that changes the tables |
| **Deadlock** | Two people each waiting for the other, so nobody can move |

## 3. Numbers to remember

Paths start in `src/`.

| What | Value | Where |
|---|---|---|
| A login (session) lasts | **7 days** | `lib/auth/tokens.ts` |
| Wrong passwords allowed | **5**, then locked | `db/queries/login-attempts.ts` |
| The lock lasts | **15 minutes** | same |
| Password length | at least 8 characters, at most 72 bytes | `lib/validation/auth.ts` |
| bcrypt cost (how slow the scrambling is) | 10, meaning 1024 rounds | `lib/auth/password.ts` |
| Login token | 32 random bytes, stored only as a hash | `lib/auth/tokens.ts` |
| Longest booking | **90 days**, first and last day count | `lib/validation/booking.ts` |
| Price per day | Rs 1 to 1,000,000, at most 2 decimals | `lib/validation/item.ts` |
| Money in the database | `numeric(10,2)`, up to 99,999,999.99 | migrations |
| Rating | 1 to 5 stars, one review per person per booking | `reviews` table |
| Photos | up to 4 per item, 5 MB each, JPG or PNG | `lib/uploads.ts` |
| Items per page | 9 | `db/queries/items.ts` |
| Tables | **10**, plus one that remembers which migrations ran | migrations |
| Rules in the database | 12 foreign keys, 23 CHECKs, 2 exclusion constraints | migrations |
| Views and tests | 2 views, 218 tests | |

## 4. The tables

| Table | One row is... | Good to know |
|---|---|---|
| `users` | one account | `Sita@x.com` and `sita@x.com` count as the same email |
| `sessions` | one logged-in browser | has an expiry date |
| `login_attempts` | the wrong passwords for one email | not linked to `users`, on purpose |
| `verification_requests` | one ID photo sent to the admin | only one waiting request per person |
| `categories` | Tools, Cameras... | |
| `items` | one listing | price above 0; can be hidden with `is_active` |
| `item_images` | one photo of an item | |
| `bookings` | one request or rental | **the most important table**: dates, agreed price and deposit, status |
| `deposits` | the deposit of one booking | at most one per booking |
| `reviews` | one rating | you can't review yourself |

**How they connect.** One user can have many items. One item can have many bookings. One user can make many
bookings. So `bookings` is the bridge between people and items (a **many-to-many** link). One booking has at
most one deposit and at most two reviews, one from each side.

**Our two views.** `item_ratings` works out the average rating of each item, and the pages use it.
`available_items` lists active items. The spec asked for it, but the app ended up not using it. Just say so if asked.

**What if something gets deleted?** For every link we chose what should happen:
- **It goes too** (`CASCADE`). Delete an item and its photos go, because photos of nothing are useless. Same for
  a user's sessions and ID requests, and a booking's deposit and reviews.
- **Not allowed** (`RESTRICT`). You can't delete an item that has bookings, a user who has items or bookings, or
  a category that has items. We'd lose history.
- **Keep it, but empty the link** (`SET NULL`). If an admin account is deleted, the ID decision stays and only "who
  decided" becomes empty.

## 5. The life of a booking

```
pending ──> approved ──> active ──> completed
   │            │
   │            └──> cancelled   (deposit refunded in full)
   └──> rejected or cancelled

deposit: held ──> refunded | partially_refunded | forfeited
```

In words: a request starts as **pending** (waiting). The owner **approves** or **rejects** it. When the item is
handed over it becomes **active**, and after the return it is **completed**. The deposit starts as **held** and ends
as fully refunded, partly refunded, or kept by the owner (**forfeited**).

You'll also see **Overdue** (should be back by now) and **Expired** (nobody answered before the start date) on
the website. We don't store those two. We compare the date with today each time, so they are always correct.

## 6. The five big ideas

If you understand these five, you can answer most of the viva.

### 1. The same item can't be booked twice

Think of a hotel that can't give one room to two guests on the same night. Our database works like that:

```sql
CONSTRAINT bookings_no_overlap EXCLUDE USING gist (
  item_id WITH =,
  daterange(start_date, end_date, '[]') WITH &&
) WHERE (status IN ('approved', 'active'))
```

Read it as: "Refuse a booking if there is already one for the **same item** (`=`) with **overlapping dates**
(`&&`). Only look at approved and active bookings." This is called an **exclusion constraint**. The `'[]'` means
the first and last day both count.

To check this quickly, PostgreSQL uses a special index called GiST, which understands date ranges. It doesn't
understand a plain "same item" check, so we switched on a small add-on called **`btree_gist`**.

### 2. Approving is all or nothing

When an owner clicks Approve, four things happen:
1. We lock the item, so another approval for it has to wait.
2. The booking becomes approved (only if you own the item, it is still waiting, and it hasn't expired).
3. The deposit is created, with the amount the renter agreed to.
4. Other waiting requests for overlapping dates are rejected.

These are one **transaction**. Think of a bank transfer: taking money from one account and adding it to another
must both happen, or neither. If step 3 fails, step 2 is undone as well.
(Code: `approveBooking` in `services/booking-service.ts`.)

### 3. You can only change your own things

We don't check first and change later. The check is part of the change itself:
`UPDATE items ... WHERE id = $1 AND owner_id = $2`. In words: "change item 5, *but only if it belongs to me*." If it
isn't yours, the database finds nothing to change.

### 4. Nobody can sneak SQL into our forms

**SQL injection** means typing SQL into a form and hoping the database runs it. We never glue what you type into
our SQL. We write `$1` as an empty slot and send your text separately, like filling in a blank on a form. The
database treats it as plain text, whatever it says.

### 5. Every fact is stored once

This is **normalization**, and our tables are in **3NF** (third normal form). For example, an item doesn't store the
word "Tools", it stores a link to the category. If we rename the category, we change it in one place. In the same way,
photos are separate rows and not columns like `photo1, photo2`, and an owner's name is stored only in `users`.

---

## 7. FAQ: how things work

### Logging in

**How long does a session last?**
7 days from the moment you log in. Using the site doesn't make it longer. After 7 days you simply log in again.

**What actually happens after 7 days?**
Each session has an expiry date. On every page we ask the database for a session that has *not* expired. If it
finds none, you're logged out. The old row stays in the table because we don't clean up yet.

**Can I be logged in on my phone and laptop together?**
Yes. Each one gets its own row in `sessions`. Logging out on the phone doesn't touch the laptop.

**What happens if I keep typing the wrong password?**
After 5 wrong tries that email is locked for 15 minutes. During that time even the correct password is refused,
so guessing on is pointless.

**When does the counter start again?**
When you log in successfully, or after 15 minutes without a wrong try.

**What is stored in the cookie?**
Only a long random code (the token), nothing about you. The database keeps a scrambled copy (hash) of it to compare.
The cookie also has two safety settings: `httpOnly`, so scripts on the page can't read it, and `sameSite`, so other
websites can't send forms in your name.

**How are passwords stored?**
Never as you typed them. bcrypt mixes in random data (the **salt**) and scrambles it. So two people with the same password
still have different hashes. The stored text holds the version, the cost, the salt and the hash.

### Bookings and money

**If I book 1 to 3 December, how many days is that?**
Three. The first and last day both count. So someone else can't book 3 to 5 December, but 4 to 6 is fine.

**How is the price worked out?**
Number of days × price per day. We save the result when the renter asks, so it can't change later.

**When does the deposit appear?**
When the owner approves. A waiting request has no deposit record yet, only the agreed amount.

**Does Rentify take the money?**
No. The renter pays the owner directly when they meet. We only keep the record.

**Who can cancel, and when?**
The renter can cancel while it is waiting or approved. The owner can cancel once it is approved (before that, they
just reject it). After the hand-over nobody can cancel, because the item is already out.

**Can the owner hand the item over early?**
No, only from the start date on. Otherwise two friends could "finish" a rental that never started and give each
other 5 stars.

**Who can see my phone number and email?**
Only the other person in that booking, and only while it is approved or active. They need it to meet.

**Can the admin rent things too?**
No. The person who checks everyone's ID shouldn't be trading on the site.

### The database

**Which indexes did you add?**
On the columns we search or join by: the links between tables, plus city, price and booking status. Primary keys and
unique columns get an index automatically.

**How are the id numbers made?**
The database counts up by itself: 1, 2, 3... In SQL this is `GENERATED ALWAYS AS IDENTITY`, the modern version of `SERIAL`.

**How do you change a table later?**
We add a new numbered file in `db/migrations/`. We never edit an old one, because it already ran on everyone's
computer and won't run again.

**What is your isolation level?**
READ COMMITTED, PostgreSQL's default. It means that you only see changes others have finished saving, never their
half-done work.

**What do the error codes mean?**
The database answers with a code when it refuses something, and we turn it into a friendly message:

| Code | Meaning | Example |
|---|---|---|
| 23505 | must be unique | email already registered |
| 23514 | a CHECK rule was broken | refund bigger than the deposit |
| 23503 or 23001 | something still depends on it | deleting an item with bookings |
| 23P01 | exclusion constraint | dates already taken |
| 40P01 | deadlock | what we had before adding the lock |

## 8. FAQ: why did you do it this way?

### Design choices

**Why PostgreSQL and not MySQL?**
PostgreSQL understands date ranges and can refuse overlapping ones by itself. MySQL has no exclusion constraints, so
we would have to prevent double bookings with extra code.

**The item already has a price and deposit. Why save them on the booking again?**
Because they are two different facts. The item says what the owner asks *today*. The booking says what the renter
*agreed to*. It's like a receipt: if the shop raises its prices tomorrow, your receipt doesn't change. The professor
found this one: before our fix, an owner could raise the deposit after the request.

**You store `is_verified` on the user. Isn't that a duplicate?**
Yes, a small one that we chose on purpose. We could look through the ID requests each time, but we need the answer
constantly. Both are updated in the same transaction, so they can't disagree. This is called **controlled redundancy**.

**A review also stores who is being reviewed. Why?**
We could work it out from the booking, but saving it makes "show all ratings of this person" a simple question. The
database fills it in itself, so nobody can fake it.

**Why do deposits have their own table?**
Not every booking has a deposit, and a deposit has its own status, amounts and rules. Mixing that into `bookings` would leave
many empty columns.

**Why `numeric` for money and not `float`?**
A float is only *almost* exact. It can't even store 0.1 perfectly. That's fine for a temperature, but not for money.

**Why `date` and not a date with a time?**
People rent by the day. Without a time there is no confusion about time zones.

**Why are statuses plain text with a CHECK, and not an ENUM?**
Both allow only the values we listed. The CHECK is easier to change later.

**Why isn't `login_attempts` linked to `users`?**
Because we also count wrong tries for emails that have no account. If only real accounts got locked, an attacker could
use the lock to find out who is registered.

### Double bookings and timing

**Why not simply check in the code whether the dates are free?**
We do, to show a friendly message. But it isn't enough. Imagine two approvals at the same second: both check, both
see "free", both save. The database rule can't be tricked that way.

**Why not use UNIQUE or CHECK for this?**
UNIQUE only notices values that are *exactly equal*, and 1–5 December isn't equal to 3–8 December. CHECK only looks at
one row at a time. Here we have to compare two rows, and that's what an exclusion constraint is for.

**Then why can several people ask for the same dates?**
Asking doesn't reserve anything. The owner picks one, and the others are rejected automatically.

**Why is there a second exclusion constraint?**
It stops *one person* from sending the same request again and again. Different people can still ask for the same dates.

**What does `FOR UPDATE` do?**
It locks the item while one approval is running. Before, two overlapping approvals at the same moment got stuck:
each held its own booking and waited for the other one. It's like two people in a narrow corridor, each waiting for
the other to step back. That's a **deadlock**. Now both need the item first, so they queue up.

**If you removed that lock, could an item be double-booked?**
No, and this is a favourite trick question. The exclusion constraint still prevents it. Only the deadlock error would come back.

**Why does the update say `WHERE status = 'pending'`?**
So it only works on requests that are still waiting. If you click Approve twice, the second click finds nothing to change.

### Security

**Why bcrypt for passwords, and not SHA-256?**
SHA-256 is very fast. That sounds good, but it lets an attacker try billions of guesses. bcrypt is slow on purpose. You don't
notice it when you log in once, but an attacker does.

**Then why is SHA-256 fine for the login token?**
People choose weak passwords, but our token is a huge random number. Nobody can guess it, so slowing them down isn't needed.

**Why scramble the token at all?**
If someone stole our database, they'd only have scrambled tokens. Those don't work for logging in.

**Why keep sessions in the database and not use JWT?**
A JWT is a pass that stays valid until it expires, even after you log out. With our table we delete the row and the login is
really over.

**Why do a wrong email and a wrong password show the same message?**
"This email doesn't exist" would help an attacker find out who has an account. We even do the slow password check for
unknown emails, so the waiting time gives nothing away either.

**Why do people get "404 not found" and not "forbidden"?**
"Forbidden" would tell them that the page exists. With 404 they learn nothing.

**Is `proxy.ts` your security?**
No. It only sends visitors without a cookie to the login page, to be helpful. The real checks are the ones at the start of every
action and in the SQL.

**Why do you need both the 90-day limit and the price limit?**
Because of the size of the money column. 1,000,000 × 90 = 90 million, which fits (the limit is about 100 million). With only
one of the two limits, the total could still be too big and cause an error page.

## 9. FAQ: what if something goes wrong?

**What if creating the deposit fails while approving?**
Everything is undone (rollback). The request is still waiting, as if nobody clicked.

**What if the owner refunds more than the deposit?**
The database refuses, everything is undone, and the rental stays active. The owner sees a message next to the field.

**What if the owner keeps money but gives no reason?**
Also refused. A rule in the database (`deposits_reason_required`) says there must be a reason.

**What if I change the id in the request to someone else's item?**
Nothing happens. The item doesn't belong to you, so no row matches.

**What if I delete an item that has bookings?**
The database refuses, because the history would be lost. You can deactivate it, which hides it from search.

**What if an owner deactivates an item that is already booked?**
It disappears from search, but the bookings that exist go on as normal.

**What if someone searches for `%`?**
In SQL searches `%` means "anything", so it would show every item. We make sure it is treated as a normal character.

**What if the server is in another country?**
"Today" is always Nepal's date in our code (`todayISO()`), wherever the server is.

**What if two admins approve the same ID at the same time?**
The first one wins. For the second, the request is no longer waiting, so nothing changes.

## 10. Practice: write a query

The examiner may ask you to write one. Try it yourself first, then look. They all work on our demo data.

```sql
-- Which items were never booked?
-- LEFT JOIN keeps items without a booking; for those, the booking side is empty (NULL).
SELECT i.title FROM items i LEFT JOIN bookings b ON b.item_id = i.id WHERE b.id IS NULL;

-- How much did each owner earn from finished rentals?
-- GROUP BY makes one line per owner, sum() adds up their bookings.
SELECT u.full_name, sum(b.total_price) AS income
FROM bookings b JOIN items i ON i.id = b.item_id JOIN users u ON u.id = i.owner_id
WHERE b.status = 'completed' GROUP BY u.id ORDER BY income DESC;

-- Which categories have more than one item?
-- WHERE filters rows before grouping, HAVING filters the groups afterwards.
SELECT c.name, count(*) FROM categories c JOIN items i ON i.category_id = c.id
GROUP BY c.id HAVING count(*) > 1;

-- Which items cost more than the average?
-- The part in brackets (a subquery) runs first and gives the average.
SELECT title, price_per_day FROM items WHERE price_per_day > (SELECT avg(price_per_day) FROM items);

-- Which rentals are overdue right now?
SELECT id, end_date FROM bookings WHERE status = 'active' AND end_date < current_date;
```

**A nice demo: let the database say no.** Run `pnpm seed`, then this. We try to book an item for days that are already taken.
`ROLLBACK` at the end undoes everything, so it's safe:

```sql
BEGIN;
INSERT INTO bookings (item_id, renter_id, start_date, end_date, total_price, security_deposit, status)
VALUES (7, 4, current_date + 4, current_date + 6, 1800, 5000, 'approved');
-- ERROR: conflicting key value violates exclusion constraint "bookings_no_overlap"
ROLLBACK;
```

**Small changes they may ask you to make live:**

| They say | You open |
|---|---|
| "Lock after 3 wrong passwords" | `isLoginLocked` in `src/db/queries/login-attempts.ts` |
| "Allow only 30 days" | `MAX_BOOKING_DAYS` in `src/lib/validation/booking.ts` |
| "Make the session 1 day" | `SESSION_DURATION_MS` in `src/lib/auth/tokens.ts` |
| "Show 12 items per page" | `PAGE_SIZE` in `src/db/queries/items.ts` |
| "Add a column or rule to a table" | a new file `db/migrations/005_....sql`, then `pnpm migrate` and `pnpm migrate:test` |

Afterwards run `pnpm test`. If a test still expects the old number, it goes red. That's normal, and you can say so: "the
test is doing its job, now I'd update it."

## 11. What isn't perfect

It looks good to say these before they find them:

- **Fake ratings are harder, not impossible.** Two friends can still make a booking that starts *today*, finish it and give each
  other 5 stars.
- **The renter has little say at the return.** They can't mark an item as returned or argue about a deduction. If the owner never
  settles, the deposit stays "held".
- **The login lock can be misused.** Someone could type 5 wrong passwords for *your* email and lock you out for 15 minutes. Also
  limiting by IP address would help.
- **We don't clean up.** Old sessions and old ID photos stay. There is also no password reset or email verification.
- **Status order is checked by our SQL, not by a trigger.** Someone working directly in the database could skip a step.

## 12. The AI question

They will ask, so be honest. An AI coding agent wrote most of the first drafts, following our spec and our rules file (`AGENTS.md`).
We reviewed and tested them, and our tracker says so openly.

It helps to have an example of a mistake we caught: at first the AI checked ownership in a separate step, and we moved it into the SQL
itself (big idea 3). More examples and the full list of tools are in section 14 of [`read-details.md`](read-details.md).

**If you don't know an answer,** don't guess. Say "I'm not sure, let me look at the code" and open the file from part 3. Knowing
where to look is also a good answer.
