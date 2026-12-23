"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/guards";
import { returnSettlementSchema } from "@/lib/validation/booking";
import { parseForm } from "@/lib/validation/form";
import { idSchema } from "@/lib/validation/id";
import { approveBooking, handOverBooking, rejectBooking } from "@/services/booking-service";
import { settleReturn } from "@/services/return-service";
import type { FormState } from "@/types/forms";

const PAGE = "/dashboard";

function bookingIdFrom(formData: FormData): string {
  const parsed = idSchema.safeParse(formData.get("bookingId"));
  if (!parsed.success) redirect(`${PAGE}?error=unknown`);
  return parsed.data;
}

// Every action ends here: refresh the pages that list bookings, then show the result.
function finish(result: string): never {
  revalidatePath(PAGE);
  revalidatePath("/bookings");
  redirect(`${PAGE}?${result}`);
}

// Each action re-checks the user and re-checks that they own the item, inside the
// service. The page being owner-only is not treated as proof of anything.
export async function approveBookingAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const result = await approveBooking(bookingIdFrom(formData), user.id);
  if (result === "clash") finish("error=clash");
  finish(result === "approved" ? "ok=approved" : "error=not-allowed");
}

export async function rejectBookingAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const result = await rejectBooking(bookingIdFrom(formData), user.id);
  finish(result === "done" ? "ok=rejected" : "error=not-allowed");
}

export async function handOverAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const result = await handOverBooking(bookingIdFrom(formData), user.id);
  finish(result === "done" ? "ok=handed-over" : "error=not-allowed");
}

// RET-1: the owner confirms the return and settles the deposit, in one transaction.
export async function settleReturnAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();

  const form = parseForm(returnSettlementSchema, formData, ["returnNote", "refundAmount", "reason"]);
  if (form.failed) return form.failed;

  // The owner check happens inside the service, in the UPDATE's WHERE clause.
  const result = await settleReturn({ ...form.data, ownerId: user.id });

  if (result === "invalid-refund") {
    return {
      fieldErrors: {
        refundAmount: ["This must be between Rs 0 and the deposit. If you keep any of it, give a reason too."],
      },
      values: form.values,
    };
  }
  finish(result === "done" ? "ok=settled" : "error=not-allowed");
}
