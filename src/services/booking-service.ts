import "server-only";
import { withTransaction } from "@/db";
import {
  cancelBookingAsParticipant,
  changeStatusAsOwner,
  rejectOverlappingPending,
} from "@/db/queries/bookings";
import { createDepositForBooking, refundDepositInFull } from "@/db/queries/deposits";

// Why these are "results" and not thrown errors: each one is a normal outcome the page
// needs to explain to the user, not a crash.
export type ApproveResult = "approved" | "not-pending" | "clash";
export type SimpleResult = "done" | "not-allowed";

const EXCLUSION_VIOLATION = "23P01";

/**
 * Approving is the heart of the booking flow, and it touches three things at once:
 *   1. the booking becomes approved,
 *   2. a deposit is created for it (BR-5),
 *   3. every overlapping pending request for the same item is rejected (BR-7).
 * They run in ONE transaction, so the database can never be left half-updated. If the
 * exclusion constraint refuses the approval (BR-6: the item is already booked for those
 * dates), everything rolls back and the owner is told.
 */
export async function approveBooking(bookingId: string, ownerId: string): Promise<ApproveResult> {
  try {
    return await withTransaction(async (tx) => {
      // Owner and "still pending" are both checked by the UPDATE's WHERE clause.
      const moved = await changeStatusAsOwner(bookingId, ownerId, ["pending"], "approved", "decided", tx);
      if (!moved) return "not-pending";

      await createDepositForBooking(bookingId, tx);
      await rejectOverlappingPending(bookingId, tx);
      return "approved";
    });
  } catch (err) {
    if (typeof err === "object" && err !== null && (err as { code?: string }).code === EXCLUSION_VIOLATION) {
      return "clash"; // the dates were taken by another approved booking
    }
    throw err;
  }
}

// Rejecting changes one row in one table, so it needs no transaction.
export async function rejectBooking(bookingId: string, ownerId: string): Promise<SimpleResult> {
  const moved = await changeStatusAsOwner(bookingId, ownerId, ["pending"], "rejected", "decided");
  return moved ? "done" : "not-allowed";
}

/**
 * Cancelling. A renter may cancel while the booking is pending or approved; the owner
 * may cancel an approved one (both rules live in the query's WHERE clause). Cancelling an
 * APPROVED booking also refunds the deposit in full (BR-11), so both changes run in one
 * transaction. A pending booking has no deposit yet, so the refund simply matches nothing.
 */
export async function cancelBooking(bookingId: string, userId: string): Promise<SimpleResult> {
  return withTransaction(async (tx) => {
    const cancelled = await cancelBookingAsParticipant(bookingId, userId, tx);
    if (!cancelled) return "not-allowed";

    await refundDepositInFull(bookingId, tx);
    return "done";
  });
}

// Handing the item over starts the rental: approved becomes active.
export async function handOverBooking(bookingId: string, ownerId: string): Promise<SimpleResult> {
  const moved = await changeStatusAsOwner(bookingId, ownerId, ["approved"], "active", "handedOver");
  return moved ? "done" : "not-allowed";
}
