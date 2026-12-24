# Rentify: Requirements Specification

**Version:** 0.1 (draft)
**Purpose:** Source of truth for development. AI tools and developers build only what is written here. If something is missing, update this file first, then build.

Priority legend: **P0** = must work for the viva, **P1** = should have, **P2** = only if time remains.

---

## 1. Purpose and scope

Rentify lets users list idle items for rent, browse available items, request bookings, and track rental periods, security deposits and returns. See `notes.md` for the stack and architecture.

**Out of scope:** real payments, chat, maps, email or SMS, real-time updates, mobile app.

## 2. Roles

| Role | Description |
|---|---|
| Visitor | Not logged in. Can browse and view items. |
| User | Registered account. Can be both owner (lists items) and renter (books items). |
| Verified user | A user whose ID verification was approved. Required to list items or request bookings. |
| Admin | Reviews verification requests and sees site-wide overviews. Cannot list items or request bookings. Created through seed data, not through registration. |

**Owner** and **renter** are roles a user plays within a booking, not account types. A user cannot book their own item.

## 3. Business rules

| ID | Rule |
|---|---|
| BR-1 | Only verified users can list items or request bookings. |
| BR-2 | A user cannot request a booking for their own item. |
| BR-3 | A booking has a start date and an end date, both inclusive. End date must be on or after the start date. Start date cannot be in the past when the request is made. A booking can be at most 90 days. |
| BR-4 | Total price = (number of days) x (item price per day). It is stored on the booking at request time and does not change if the item price changes later. |
| BR-5 | The item's security deposit is stored on the booking at request time, like the price, and copied to the deposit record when the booking is approved. Later changes to the item do not affect it. |
| BR-6 | Two bookings with status `approved` or `active` for the same item cannot overlap in dates. This is enforced by the database. |
| BR-7 | Pending requests may overlap. When one request is approved, all other pending requests for the same item that overlap it are automatically rejected in the same transaction. |
| BR-8 | Booking statuses: `pending`, `approved`, `rejected`, `cancelled`, `active`, `completed`. |
| BR-9 | Allowed status changes: pending to approved, rejected or cancelled; approved to active or cancelled; active to completed. No other changes. |
| BR-10 | Deposit statuses: `held`, `refunded`, `partially_refunded`, `forfeited`. A deposit is created as `held` when its booking is approved. `held` means the owner has it: the renter pays the owner directly at hand-over, and Rentify only keeps the record. |
| BR-11 | If an approved booking is cancelled before handover, its deposit is set to `refunded` in full. |
| BR-12 | When the owner settles a return, the refund amount must be between 0 and the deposit amount. A reason is required if the refund is less than the full deposit. |
| BR-13 | Reviews are allowed only for `completed` bookings, and only by the owner or the renter of that booking. Each person can review once per booking. Rating is an integer from 1 to 5. |
| BR-14 | An item's rating is the average of the ratings the renters gave to its owner on bookings of that item. A user's rating is the average of all ratings they received. |
| BR-15 | An item that has any bookings cannot be deleted (the foreign key uses `ON DELETE RESTRICT` to keep booking history). The owner can deactivate it instead (hidden from browsing). |
| BR-16 | "Overdue" is derived: a booking is overdue when its status is `active` and its end date is before today. It is not a stored status. |
| BR-17 | "Expired" is derived too: a request is expired when it is still `pending` and its start date is before today. It cannot be approved, and is shown under past bookings. |
| BR-18 | A renter cannot have two `pending` requests for the same item with overlapping dates. This is enforced by the database. |
| BR-19 | While a booking is `approved` or `active`, its renter and the item's owner see each other's phone (if given) and email on the booking page. Nobody else does, and not at any other status. |

## 4. Functional requirements

Each requirement has a user story and acceptance criteria (AC). Every AC should map to at least one test.

### 4.1 Authentication (AUTH)

**AUTH-1 (P0): Register.** As a visitor, I want to create an account so I can use Rentify.
- AC: Form takes full name, email, phone (optional), password and confirm password.
- AC: Email must be valid and unique. A duplicate email shows an error and creates nothing.
- AC: Password is at least 8 characters.
- AC: The password is stored only as a bcrypt hash (`bcryptjs`).
- AC: New accounts have role `user` and are unverified.

**AUTH-2 (P0): Login and logout.** As a user, I want to log in and out securely.
- AC: Correct credentials create a session (row in `sessions`) and set an httpOnly cookie.
- AC: Wrong email or wrong password shows the same generic error.
- AC: 5 wrong passwords in a row lock that email for 15 minutes, whether or not it has an account.
- AC: Logout deletes the session row and clears the cookie.
- AC: Expired sessions are rejected.

**AUTH-3 (P0): Route protection.** As the system, I must protect private pages and actions.
- AC: Visitors are redirected to login from private pages.
- AC: Every Server Action checks the current user itself, independent of `proxy.ts`.
- AC: Users cannot read or change other users' bookings, items or verification data.

### 4.2 Verification (VER)

**VER-1 (P0): Submit verification.** As a user, I want to submit an ID document so I can become verified.
- AC: User uploads one image (JPG or PNG, size-limited) and chooses a document type.
- AC: A `verification_requests` row is created with status `pending`.
- AC: A user with a pending request cannot submit another. A rejected user can resubmit.

**VER-2 (P0): Admin review.** As an admin, I want to approve or reject requests.
- AC: Admin page lists pending requests with the document image.
- AC: Approving sets the request to `approved` and `users.is_verified = true`, in one transaction.
- AC: Rejecting sets the request to `rejected` and stores an admin note.
- AC: Non-admins get a 403 or redirect on admin pages and actions.

**VER-3 (P0): Gate actions.** As the system, I enforce BR-1.
- AC: Unverified users see a message with a link to verify when they try to list or book.
- AC: The server rejects the action even if the UI is bypassed.

### 4.3 Items (ITEM)

**ITEM-1 (P0): Create listing.** As a verified user, I want to list an item.
- AC: Fields: title, description, category, price per day, security deposit, condition, city.
- AC: Price per day is Rs 1 to Rs 1,000,000. Security deposit is 0 or more. Both have at most 2 decimals.
- AC: At least one image can be uploaded (type and size checked), up to 4.
- AC: The item is created with `owner_id` set to the current user and `is_active = true`.

**ITEM-2 (P0): Edit and deactivate.** As an owner, I want to manage my listings.
- AC: Only the owner can edit or deactivate an item.
- AC: Deactivated items do not appear in browse or search but remain visible in the owner's dashboard.
- AC: Deleting is blocked when BR-15 applies.

**ITEM-3 (P0): Item detail page.** As anyone, I want to see an item's details.
- AC: Shows title, description, images, price, deposit, condition, city, owner name, owner rating, item rating, and reviews.
- AC: Shows a booking form for verified users who are not the owner.

### 4.4 Browse and search (SEARCH)

**SEARCH-1 (P0): Browse and filter.** As a visitor, I want to find items.
- AC: Listing page shows active items, newest first, with pagination.
- AC: Filters: keyword (title and description), category, price range, city.
- AC: Optional date filter: only items with no `approved` or `active` booking overlapping the chosen dates.
- AC: All filters use parameterized queries.

### 4.5 Bookings (BOOK)

**BOOK-1 (P0): Request booking.** As a verified user, I want to request an item for a date range.
- AC: Validates BR-2 and BR-3.
- AC: The booking is created as `pending` with total price (BR-4) and deposit (BR-5).
- AC: Dates that conflict with an `approved` or `active` booking show a clear error.

**BOOK-2 (P0): Approve or reject.** As an owner, I want to respond to requests.
- AC: Owner sees incoming requests for their items.
- AC: Approving, in one transaction: sets status `approved`, creates the deposit as `held` (BR-5, BR-10), and auto-rejects overlapping pending requests (BR-7).
- AC: If the database exclusion constraint rejects the approval, the owner sees a friendly conflict message and nothing is changed.
- AC: Rejecting sets status `rejected`.
- AC: A request whose start date has passed cannot be approved (BR-17).
- AC: Only the item's owner can approve or reject.

**BOOK-3 (P0): Cancel.** As a renter or owner, I want to cancel when plans change.
- AC: Renter can cancel `pending` or `approved` bookings. Owner can cancel `approved` bookings.
- AC: Cancelling an approved booking sets the deposit to `refunded` in full (BR-11), in one transaction.
- AC: `active` and `completed` bookings cannot be cancelled.

**BOOK-4 (P0): Hand over.** As an owner, I want to mark the item as handed over.
- AC: Only `approved` bookings can become `active`, and only from the start date onwards. The handover time is recorded.

**BOOK-5 (P0): My bookings.** As a renter, I want to track my bookings.
- AC: Lists my bookings with item, dates, status, total price and deposit status.
- AC: Overdue bookings are highlighted (BR-16).

### 4.6 Deposits and returns (RET)

**RET-1 (P0): Settle return.** As an owner, I want to confirm the return and settle the deposit.
- AC: Only `active` bookings can be settled, only by the item's owner.
- AC: Owner enters a condition note and a refund amount (BR-12).
- AC: In one transaction: booking becomes `completed`, return time is recorded, deposit gets its final status (`refunded` if the full amount, `forfeited` if 0, otherwise `partially_refunded`), and the refund amount, reason and settle time are stored.
- AC: If any step fails, nothing is changed.

**RET-2 (P1): Deposit visibility.** As a renter, I want to see what happened to my deposit.
- AC: Booking detail shows the deposit amount, status, refunded amount and the owner's reason.

### 4.7 Reviews and ratings (REV)

**REV-1 (P0): Leave a review.** As a participant in a completed booking, I want to review the other party.
- AC: Enforces BR-13. A second review by the same person on the same booking is rejected.
- AC: Rating 1 to 5, comment optional and length-limited.

**REV-2 (P0): Show ratings.** As anyone, I want to see ratings.
- AC: Item pages show the average rating (BR-14) and the list of reviews.
- AC: Items without reviews show "No reviews yet".

### 4.8 Dashboards (DASH)

**DASH-1 (P0): Owner dashboard.** As an owner, I want one place to manage my business.
- AC: Shows my listings (with active or inactive state), incoming requests grouped by status, and active rentals with overdue highlighting.

**DASH-2 (P1): Summary numbers.** As an owner, I want basic totals.
- AC: Shows count of completed rentals and total rental income from completed bookings (read from a view or query).

### 4.9 Admin (ADM)

**ADM-1 (P1): Admin overview.** As an admin, I want a simple overview.
- AC: Shows counts of users, items, bookings by status, and pending verifications.

**ADM-2 (P2): Overdue report.** As an admin, I want to see overdue rentals.
- AC: Lists active bookings past their end date.

## 5. Data requirements

Table names and key columns. Types, exact names and full constraints are defined in `db/migrations/`, which must match the ER diagram exactly.

| Table | Key columns | Notes |
|---|---|---|
| `users` | id, full_name, email (unique), password_hash, phone, role, is_verified, created_at | role in (`user`, `admin`) |
| `sessions` | id, user_id (FK), token_hash (unique), expires_at, created_at | Deleted when the user is deleted |
| `login_attempts` | email (PK), failed_count, last_failed_at | Not linked to `users`, so unknown emails are counted too |
| `verification_requests` | id, user_id (FK), document_type, document_path, status, admin_id (FK), admin_note, submitted_at, reviewed_at | status in (`pending`, `approved`, `rejected`) |
| `categories` | id, name (unique) | Seeded |
| `items` | id, owner_id (FK), category_id (FK), title, description, price_per_day, security_deposit, condition, city, is_active, created_at | price_per_day > 0, security_deposit >= 0 |
| `item_images` | id, item_id (FK), image_path, position | Deleted with the item |
| `bookings` | id, item_id (FK), renter_id (FK), start_date, end_date, total_price, security_deposit, status, created_at, decided_at, handed_over_at, returned_at, return_note | CHECK end_date >= start_date; **exclusion constraint** on (item_id, daterange(start_date, end_date, '[]')) where status in (`approved`, `active`); a second one on (item_id, renter_id, dates) where status is `pending` |
| `deposits` | id, booking_id (FK, unique), amount, status, refunded_amount, reason, created_at, settled_at | CHECK refunded_amount between 0 and amount |
| `reviews` | id, booking_id (FK), reviewer_id (FK), reviewee_id (FK), rating, comment, created_at | UNIQUE (booking_id, reviewer_id); CHECK rating between 1 and 5 |

Required database objects:
- Indexes on the foreign keys we search or join by (not `verification_requests.admin_id` and `reviews.reviewer_id`, which are rarely searched), plus `items(city)`, `items(category_id)`, `items(price_per_day)`, `bookings(item_id, status)`.
- Extension `btree_gist` (needed for the exclusion constraint).
- View `item_ratings` (item_id, average rating, review count).
- View `available_items` (active items, optionally used by search).
- Foreign key `ON DELETE` behavior must be chosen deliberately and documented in the report.

Constraints that cannot be a simple `CHECK` (for example "start date not in the past" and "renter is not the owner") are enforced in the service layer and covered by tests.

## 6. Non-functional and security requirements

| ID | Requirement |
|---|---|
| NFR-1 | **No ORM.** All database access is raw SQL in `src/db/queries/`. |
| NFR-2 | **All queries are parameterized.** No SQL built with string concatenation or template-literal interpolation of user data. |
| NFR-3 | Passwords are hashed with bcrypt (`bcryptjs`). Plain-text passwords are never stored or logged. |
| NFR-4 | Session tokens are random and long. Only their hash is stored. Cookies are httpOnly and sameSite. Sessions expire. |
| NFR-5 | Every Server Action validates input with Zod and performs its own auth and ownership check. |
| NFR-6 | Multi-table writes run in a database transaction. |
| NFR-7 | Uploads are checked for file type and size. Files are saved under generated names, not user-supplied names. |
| NFR-8 | Errors shown to users are generic where leaking details would help an attacker (login, authorization). |
| NFR-9 | Secrets (database URL, etc.) are in `.env.local`, never committed. `.env.example` is provided. |
| NFR-10 | The app runs from a clean clone with documented steps: install, create database, run migrations, run seed, start. |
| NFR-11 | UI uses shadcn/ui components and is usable on a laptop screen. Mobile polish is optional. |

## 7. Testing requirements

Testing is focused on the database logic: Vitest tests (218 today) covering constraints, transactions, validation and hashing. Where it is quick to do so, write the test first. The UI is checked by clicking through the app, with no UI tests. Tests run against a separate `rentify_test` database whose tables are emptied before each test file.

Must be covered by tests (P0):
- Password hashing and verification, session creation, expiry and deletion
- Registration (duplicate email, validation) and login (generic error)
- Verification gate (BR-1) and admin approve and reject
- Booking request validation (BR-2, BR-3, BR-4)
- **Double-booking prevention** at the database level (BR-6)
- Approval transaction: deposit created, overlapping pending requests auto-rejected (BR-7)
- Cancellation and deposit refund (BR-11)
- Return settlement transaction, including rollback on failure (BR-12)
- Review rules (BR-13) and rating averages (BR-14)
- Ownership checks: a user cannot modify another user's item or booking

## 8. Demo data (seed)

`db/seed.sql` must create: one admin, at least three verified users, one unverified user, categories, about ten items with images, and bookings in every status (including one overdue active booking), a settled deposit of each type, and a few reviews. One command loads it.

## 9. Open questions

- Exact list of categories to seed.

## 10. Change log

| Date | Change |
|---|---|
| 2026-10-31 | Initial draft |
| 2026-11-02 | Password hashing decided: bcrypt (`bcryptjs`). Removed the resolved open question. |
| 2026-11-03 | Testing scope reduced to a small Vitest suite. Scripts are plain `.mjs` files run with `node`. |
| 2026-11-09 | `001_init.sql` written. BR-15 tightened to match the schema: items with any bookings cannot be deleted. |
| 2026-12-22 | Role clarified: admins only manage the site, they cannot list items or request bookings. |
| 2026-12-23 | Changes from project review 1: deposit fixed at request time (BR-5), hand-over from the start date (BOOK-4), at most 90 days (BR-3), price limits (ITEM-1), new BR-17 (expired), BR-18 (no duplicate requests), BR-19 (contact details), login lock (AUTH-2), deposit is paid directly to the owner (BR-10). |
| 2026-12-24 | Text corrected to match the project: which foreign keys have an index (section 5), number of tests (section 7). |
