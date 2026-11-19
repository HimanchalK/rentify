import "server-only";
import { query } from "@/db";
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
