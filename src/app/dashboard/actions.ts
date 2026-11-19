"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/guards";
import { settleSchema } from "@/lib/validation/booking";
import { approveBooking, handOverBooking, rejectBooking } from "@/services/booking-service";

const PAGE = "/dashboard";

// Each action re-checks the user and re-checks that they own the item, inside the
// service. The page being owner-only is not treated as proof of anything.
async function bookingIdFrom(formData: FormData): Promise<string> {
  const parsed = settleSchema.safeParse({ bookingId: formData.get("bookingId") });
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
