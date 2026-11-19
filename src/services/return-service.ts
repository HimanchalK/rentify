import "server-only";
import { withTransaction } from "@/db";
import { isCheckViolation } from "@/db/errors";
import { completeBookingAsOwner } from "@/db/queries/bookings";
import { settleDeposit } from "@/db/queries/deposits";

export type SettleResult = "done" | "not-allowed" | "invalid-refund";

/**
 * Settling a return (RET-1). Two tables change together, in ONE transaction:
 *   1. the booking becomes completed, with the return time and the condition note;
 *   2. the deposit gets its final status, refunded amount, reason and settle time.
 * If step 2 fails (the refund is more than the deposit, or money is kept without a
 * reason: BR-12, enforced by the deposits table's CHECK constraints), step 1 is rolled
 * back as well, so the booking is still active and nothing has changed.
 */
export async function settleReturn(input: {
  bookingId: string;
  ownerId: string;
  returnNote: string;
  refundAmount: string;
  reason: string;
}): Promise<SettleResult> {
  // An empty reason is stored as NULL, so the "reason required" constraint can see it.
  const reason = input.reason.trim() === "" ? null : input.reason.trim();

  try {
    return await withTransaction(async (tx) => {
      const completed = await completeBookingAsOwner(input.bookingId, input.ownerId, input.returnNote, tx);
      if (!completed) return "not-allowed"; // not the owner, or not out on rent

      const settled = await settleDeposit(input.bookingId, input.refundAmount, reason, tx);
      // Every approved booking gets a held deposit, so this should never happen. Throwing
      // makes withTransaction roll back step 1 rather than leave a half-settled return.
      if (!settled) throw new Error(`Booking ${input.bookingId} has no held deposit`);

      return "done";
    });
  } catch (err) {
    if (isCheckViolation(err)) return "invalid-refund";
    throw err;
  }
}
