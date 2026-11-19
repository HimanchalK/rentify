"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/guards";
import { z } from "zod";
import { bookingIdSchema, returnSettlementSchema } from "@/lib/validation/booking";
import { approveBooking, handOverBooking, rejectBooking } from "@/services/booking-service";
import { settleReturn } from "@/services/return-service";
import type { FormState } from "@/types/forms";

const PAGE = "/dashboard";

// Each action re-checks the user and re-checks that they own the item, inside the
// service. The page being owner-only is not treated as proof of anything.
async function bookingIdFrom(formData: FormData): Promise<string> {
  const parsed = bookingIdSchema.safeParse({ bookingId: formData.get("bookingId") });
  if (!parsed.success) redirect(`${PAGE}?error=unknown`);
  return parsed.data.bookingId;
}

export async function approveBookingAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const bookingId = await bookingIdFrom(formData);

  const result = await approveBooking(bookingId, user.id);
  revalidatePath(PAGE);
  revalidatePath("/bookings");

  if (result === "clash") redirect(`${PAGE}?error=clash`);
  if (result === "not-pending") redirect(`${PAGE}?error=not-allowed`);
  redirect(`${PAGE}?ok=approved`);
}

export async function rejectBookingAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const bookingId = await bookingIdFrom(formData);

  const result = await rejectBooking(bookingId, user.id);
  revalidatePath(PAGE);
  revalidatePath("/bookings");
  redirect(result === "done" ? `${PAGE}?ok=rejected` : `${PAGE}?error=not-allowed`);
}

export async function handOverAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const bookingId = await bookingIdFrom(formData);

  const result = await handOverBooking(bookingId, user.id);
  revalidatePath(PAGE);
  revalidatePath("/bookings");
  redirect(result === "done" ? `${PAGE}?ok=handed-over` : `${PAGE}?error=not-allowed`);
}

// RET-1: the owner confirms the return and settles the deposit, in one transaction.
export async function settleReturnAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();

  const raw = Object.fromEntries(formData) as Record<string, string>;
  const values = {
    returnNote: raw.returnNote ?? "",
    refundAmount: raw.refundAmount ?? "",
    reason: raw.reason ?? "",
  };

  const parsed = returnSettlementSchema.safeParse(raw);
  if (!parsed.success) return { fieldErrors: z.flattenError(parsed.error).fieldErrors, values };

  // The owner check happens inside the service, in the UPDATE's WHERE clause.
  const result = await settleReturn({ ...parsed.data, ownerId: user.id });

  if (result === "invalid-refund") {
    return {
      error: "The refund must be between Rs 0 and the deposit, and a reason is needed if you keep any of it.",
      values,
    };
  }

  revalidatePath(PAGE);
  revalidatePath("/bookings");
  redirect(result === "done" ? `${PAGE}?ok=settled` : `${PAGE}?error=not-allowed`);
}
