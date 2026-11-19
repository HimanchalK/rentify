import "server-only";
import { query } from "@/db";
import { todayISO } from "@/lib/dates";
import type { BookingStatus } from "@/types/models";

// ADM-1: whole-site counts for the admin overview, in one statement.
export async function getAdminCounts(): Promise<{ users: number; items: number; pendingVerifications: number }> {
  const rows = await query<{ users: number; items: number; pendingVerifications: number }>(
    `SELECT (SELECT count(*) FROM users)::int AS users,
            (SELECT count(*) FROM items)::int AS items,
            (SELECT count(*) FROM verification_requests WHERE status = 'pending')::int
              AS "pendingVerifications"`
  );
  return rows[0];
}

// ADM-1: how many bookings are in each status. Statuses with no bookings are left out.
export async function countBookingsByStatus(): Promise<Partial<Record<BookingStatus, number>>> {
  const rows = await query<{ status: BookingStatus; count: number }>(
    `SELECT status, count(*)::int AS count FROM bookings GROUP BY status`
  );
  return Object.fromEntries(rows.map((r) => [r.status, r.count]));
}

export type OverdueRental = {
  id: string;
  itemTitle: string;
  ownerName: string;
  renterName: string;
  endDate: string;
  daysLate: number;
};

// ADM-2 (BR-16): active rentals whose end date has passed. "Overdue" is never stored; it
// is worked out here. Today's date comes from the app (todayISO), so this list and the
// overdue badges on the dashboards always agree on what "today" is.
export function listOverdueRentals(today: string = todayISO()): Promise<OverdueRental[]> {
  return query<OverdueRental>(
    `SELECT b.id, i.title AS "itemTitle",
            owner.full_name AS "ownerName", renter.full_name AS "renterName",
            to_char(b.end_date, 'YYYY-MM-DD') AS "endDate",
            ($1::date - b.end_date) AS "daysLate"
     FROM bookings b
     JOIN items i      ON i.id = b.item_id
     JOIN users owner  ON owner.id = i.owner_id
     JOIN users renter ON renter.id = b.renter_id
     WHERE b.status = 'active' AND b.end_date < $1::date
     ORDER BY b.end_date, b.id`,
    [today]
  );
}
