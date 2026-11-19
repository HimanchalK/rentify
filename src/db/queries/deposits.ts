import "server-only";
import { db as defaultDb, query, type Db } from "@/db";

// BR-5 and BR-10: a deposit is created (status 'held' by default) when the booking is
// approved. The amount is copied from the item in the same statement, so it is the
// item's deposit as it was at that moment; later price changes do not touch it.
export async function createDepositForBooking(bookingId: string, db: Db = defaultDb): Promise<void> {
  await db.query(
    `INSERT INTO deposits (booking_id, amount)
     SELECT b.id, i.security_deposit
     FROM bookings b
     JOIN items i ON i.id = b.item_id
     WHERE b.id = $1`,
    [bookingId]
  );
}

// BR-11: an approved booking that is cancelled before handover gets its deposit back
// in full. The status check means a settled deposit is never re-opened.
export async function refundDepositInFull(bookingId: string, db: Db = defaultDb): Promise<boolean> {
  const rows = await db.query(
    `UPDATE deposits
     SET status = 'refunded', refunded_amount = amount, settled_at = now()
     WHERE booking_id = $1 AND status = 'held'
     RETURNING id`,
    [bookingId]
  );
  return rows.length > 0;
}

export async function findDepositByBooking(bookingId: string) {
  const rows = await query<{
    id: string; amount: string; status: string; refundedAmount: string; reason: string | null;
  }>(
    `SELECT id, amount, status, refunded_amount AS "refundedAmount", reason
     FROM deposits WHERE booking_id = $1`,
    [bookingId]
  );
  return rows[0] ?? null;
}
