import "server-only";
import { db as defaultDb, query, type Db } from "@/db";
import { FIRST_IMAGE } from "@/db/queries/items";
import { todayISO } from "@/lib/dates";
import type { BookingDetail, BookingWithContacts } from "@/types/models";

const BOOKING_COLUMNS = `b.id, b.item_id AS "itemId", b.renter_id AS "renterId",
  to_char(b.start_date, 'YYYY-MM-DD') AS "startDate",
  to_char(b.end_date, 'YYYY-MM-DD')   AS "endDate",
  b.total_price AS "totalPrice", b.security_deposit AS "securityDeposit", b.status, b.created_at AS "createdAt",
  b.decided_at AS "decidedAt", b.handed_over_at AS "handedOverAt",
  b.returned_at AS "returnedAt", b.return_note AS "returnNote"`;

const JOINED_COLUMNS = `${BOOKING_COLUMNS},
  i.title AS "itemTitle", i.owner_id AS "ownerId",
  ${FIRST_IMAGE} AS "itemImage",
  owner.full_name  AS "ownerName",
  renter.full_name AS "renterName",
  d.amount AS "depositAmount", d.status AS "depositStatus",
  d.refunded_amount AS "depositRefunded", d.reason AS "depositReason",
  d.settled_at AS "depositSettledAt"`;

// BR-19: contact details leave the database only while the two sides need to meet. Any other
// status gives NULL, so a page cannot show them by mistake. Only the detail page asks for them.
const CONTACT_COLUMNS = `
  CASE WHEN b.status IN ('approved', 'active') THEN owner.email  END AS "ownerEmail",
  CASE WHEN b.status IN ('approved', 'active') THEN owner.phone  END AS "ownerPhone",
  CASE WHEN b.status IN ('approved', 'active') THEN renter.email END AS "renterEmail",
  CASE WHEN b.status IN ('approved', 'active') THEN renter.phone END AS "renterPhone"`;

const JOINS = `FROM bookings b
  JOIN items i      ON i.id = b.item_id
  JOIN users owner  ON owner.id = i.owner_id
  JOIN users renter ON renter.id = b.renter_id
  LEFT JOIN deposits d ON d.booking_id = b.id`;

/**
 * BOOK-1. The request is inserted only when the item is active and the renter is NOT its
 * owner (BR-2). Both checks are in the INSERT ... SELECT itself, so the database applies
 * them even if the page or action is bypassed. Returns null when they refuse.
 * The deposit is copied from the item here, so the owner cannot raise it afterwards (BR-5).
 */
export async function createBooking(input: {
  itemId: string;
  renterId: string;
  startDate: string;
  endDate: string;
  totalPrice: number;
}): Promise<{ id: string } | null> {
  const rows = await query<{ id: string }>(
    `INSERT INTO bookings (item_id, renter_id, start_date, end_date, total_price, security_deposit)
     SELECT i.id, $2, $3, $4, $5, i.security_deposit
     FROM items i
     WHERE i.id = $1 AND i.is_active AND i.owner_id <> $2
     RETURNING id`,
    [input.itemId, input.renterId, input.startDate, input.endDate, input.totalPrice]
  );
  return rows[0] ?? null;
}

// What the renter sees: newest first.
export function listBookingsForRenter(renterId: string): Promise<BookingDetail[]> {
  return query<BookingDetail>(
    `SELECT ${JOINED_COLUMNS} ${JOINS}
     WHERE b.renter_id = $1
     ORDER BY b.created_at DESC, b.id DESC`,
    [renterId]
  );
}

// What the owner sees: every booking on any item they own.
export function listBookingsForOwner(ownerId: string): Promise<BookingDetail[]> {
  return query<BookingDetail>(
    `SELECT ${JOINED_COLUMNS} ${JOINS}
     WHERE i.owner_id = $1
     ORDER BY b.created_at DESC, b.id DESC`,
    [ownerId]
  );
}

// Does this item already have an approved or active booking over these dates?
// The database refuses the clash anyway (exclusion constraint); this is so the renter
// gets a clear message instead of a database error.
export async function hasClashingBooking(
  itemId: string,
  startDate: string,
  endDate: string
): Promise<boolean> {
  const rows = await query(
    `SELECT 1 FROM bookings
     WHERE item_id = $1
       AND status IN ('approved', 'active')
       AND daterange(start_date, end_date, '[]') && daterange($2::date, $3::date, '[]')
     LIMIT 1`,
    [itemId, startDate, endDate]
  );
  return rows.length > 0;
}

// Locks the booking's item until the transaction ends (SELECT ... FOR UPDATE), so approvals for
// the same item go one after the other. Without it, two overlapping requests approved at the
// same moment each hold their own row and wait for the other's: a deadlock.
export async function lockItemOfBooking(bookingId: string, ownerId: string, db: Db): Promise<void> {
  await db.query(
    `SELECT i.id
     FROM items i
     JOIN bookings b ON b.item_id = i.id
     WHERE b.id = $1 AND i.owner_id = $2
     FOR UPDATE OF i`,
    [bookingId, ownerId]
  );
}

/**
 * BOOK-2: pending becomes approved. Everything that must be true sits in the WHERE clause:
 *   - the item's owner must be ownerId, so another user's booking simply does not match;
 *   - it must still be pending, so two clicks at once cannot both succeed;
 *   - the start date must not have passed (BR-17), or the rental would begin late.
 * If any of them is false, no row matches, the result is null and nothing changes.
 */
export async function approveAsOwner(
  bookingId: string,
  ownerId: string,
  db: Db = defaultDb
): Promise<{ id: string } | null> {
  const rows = await db.query<{ id: string }>(
    `UPDATE bookings b
     SET status = 'approved', decided_at = now()
     FROM items i
     WHERE b.id = $1
       AND i.id = b.item_id
       AND i.owner_id = $2
       AND b.status = 'pending'
       AND b.start_date >= $3::date
     RETURNING b.id`,
    [bookingId, ownerId, todayISO()]
  );
  return rows[0] ?? null;
}

// BOOK-2: pending becomes rejected. No date check: saying no to an old request is harmless.
export async function rejectAsOwner(bookingId: string, ownerId: string): Promise<{ id: string } | null> {
  const rows = await query<{ id: string }>(
    `UPDATE bookings b
     SET status = 'rejected', decided_at = now()
     FROM items i
     WHERE b.id = $1
       AND i.id = b.item_id
       AND i.owner_id = $2
       AND b.status = 'pending'
     RETURNING b.id`,
    [bookingId, ownerId]
  );
  return rows[0] ?? null;
}

// BOOK-4: handing over starts the rental. The start date must have arrived, so a "rental"
// cannot be finished and reviewed before it begins.
export async function handOverAsOwner(bookingId: string, ownerId: string): Promise<{ id: string } | null> {
  const rows = await query<{ id: string }>(
    `UPDATE bookings b
     SET status = 'active', handed_over_at = now()
     FROM items i
     WHERE b.id = $1
       AND i.id = b.item_id
       AND i.owner_id = $2
       AND b.status = 'approved'
       AND b.start_date <= $3::date
     RETURNING b.id`,
    [bookingId, ownerId, todayISO()]
  );
  return rows[0] ?? null;
}

/**
 * Cancelling (BR-9, BOOK-3). The renter may cancel while pending or approved; the item's
 * owner only once approved. Both rules are in the WHERE clause, so anyone else, or an
 * active or completed booking, matches no row and nothing changes.
 */
export async function cancelBookingAsParticipant(
  bookingId: string,
  userId: string,
  db: Db = defaultDb
): Promise<{ id: string } | null> {
  const rows = await db.query<{ id: string }>(
    `UPDATE bookings b
     SET status = 'cancelled', decided_at = now()
     FROM items i
     WHERE b.id = $1
       AND i.id = b.item_id
       AND (   (b.renter_id = $2 AND b.status IN ('pending', 'approved'))
            OR (i.owner_id  = $2 AND b.status = 'approved'))
     RETURNING b.id`,
    [bookingId, userId]
  );
  return rows[0] ?? null;
}

// BR-7: once a booking is approved, every other PENDING request for the same item whose
// dates overlap it is rejected automatically. Runs inside the approval transaction.
export async function rejectOverlappingPending(
  bookingId: string,
  db: Db = defaultDb
): Promise<number> {
  const rows = await db.query(
    `UPDATE bookings other
     SET status = 'rejected', decided_at = now()
     FROM bookings approved
     WHERE approved.id = $1
       AND other.item_id = approved.item_id
       AND other.id <> approved.id
       AND other.status = 'pending'
       AND daterange(other.start_date, other.end_date, '[]')
           && daterange(approved.start_date, approved.end_date, '[]')
     RETURNING other.id`,
    [bookingId]
  );
  return rows.length;
}

// The booking detail page (RET-2): only the renter or the item's owner may open it.
// Anyone else gets null, so the page shows a 404 and does not even confirm it exists.
export async function findBookingForParticipant(
  bookingId: string,
  userId: string
): Promise<BookingWithContacts | null> {
  const rows = await query<BookingWithContacts>(
    `SELECT ${JOINED_COLUMNS}, ${CONTACT_COLUMNS} ${JOINS}
     WHERE b.id = $1 AND (b.renter_id = $2 OR i.owner_id = $2)`,
    [bookingId, userId]
  );
  return rows[0] ?? null;
}

/**
 * Step 1 of settling a return (RET-1): the owner marks an ACTIVE booking as completed and
 * records when it came back and in what condition. Owner and status are both in the
 * WHERE clause, so anyone else, or a booking that is not out on rent, matches no row.
 */
export async function completeBookingAsOwner(
  bookingId: string,
  ownerId: string,
  returnNote: string,
  db: Db = defaultDb
): Promise<{ id: string } | null> {
  const rows = await db.query<{ id: string }>(
    `UPDATE bookings b
     SET status = 'completed', returned_at = now(), return_note = $3
     FROM items i
     WHERE b.id = $1
       AND i.id = b.item_id
       AND i.owner_id = $2
       AND b.status = 'active'
     RETURNING b.id`,
    [bookingId, ownerId, returnNote]
  );
  return rows[0] ?? null;
}

// DASH-2: the owner's completed rentals and the income from them. total_price is the
// price stored at request time (BR-4), so later price changes do not alter the total.
export async function ownerSummary(ownerId: string): Promise<{ completedCount: number; totalIncome: string }> {
  const rows = await query<{ completedCount: number; totalIncome: string }>(
    `SELECT count(*)::int AS "completedCount",
            COALESCE(sum(b.total_price), 0) AS "totalIncome"
     FROM bookings b
     JOIN items i ON i.id = b.item_id
     WHERE i.owner_id = $1 AND b.status = 'completed'`,
    [ownerId]
  );
  return rows[0];
}

// How many requests are waiting for this owner's answer. Shown as a badge in the navbar.
// Expired requests (BR-17) no longer wait for anything, so they are not counted.
export async function countPendingForOwner(ownerId: string): Promise<number> {
  const rows = await query<{ count: number }>(
    `SELECT count(*)::int AS count
     FROM bookings b
     JOIN items i ON i.id = b.item_id
     WHERE i.owner_id = $1 AND b.status = 'pending' AND b.start_date >= $2::date`,
    [ownerId, todayISO()]
  );
  return rows[0].count;
}
