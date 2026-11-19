"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createBooking, hasClashingBooking } from "@/db/queries/bookings";
import { findItemById } from "@/db/queries/items";
import { requireUser, requireVerified } from "@/lib/auth/guards";
import { totalPrice } from "@/lib/dates";
import { bookingRequestSchema, bookingIdSchema } from "@/lib/validation/booking";
import { cancelBooking } from "@/services/booking-service";
import type { FormState } from "@/types/forms";

export async function requestBookingAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireVerified(); // BR-1: only verified users may book

  const raw = Object.fromEntries(formData) as Record<string, string>;
  const values = { startDate: raw.startDate ?? "", endDate: raw.endDate ?? "" };

  const parsed = bookingRequestSchema.safeParse(raw);
  if (!parsed.success) return { fieldErrors: z.flattenError(parsed.error).fieldErrors, values };

  const { itemId, startDate, endDate } = parsed.data;
  const item = await findItemById(itemId);
  if (!item || !item.isActive) return { error: "That item is not available.", values };

  // BR-2: you cannot rent your own item.
  if (item.ownerId === user.id) return { error: "This is your own item.", values };

  // Checked here for a clear message; the database enforces it as well (BR-6).
  if (await hasClashingBooking(itemId, startDate, endDate)) {
    return { error: "Those dates are already booked. Try different dates.", values };
  }

  // BR-4: the price is worked out now and stored on the booking.
  await createBooking({
    itemId,
    renterId: user.id,
    startDate,
    endDate,
    totalPrice: totalPrice(item.pricePerDay, startDate, endDate),
  });

  revalidatePath("/bookings");
  redirect("/bookings?ok=requested");
}

export async function cancelBookingAction(formData: FormData): Promise<void> {
  const user = await requireUser();

  const parsed = bookingIdSchema.safeParse({ bookingId: formData.get("bookingId") });
  if (!parsed.success) redirect("/bookings?error=unknown");

  const result = await cancelBooking(parsed.data.bookingId, user.id);
  revalidatePath("/bookings");
  revalidatePath("/dashboard");

  const back = formData.get("back") === "dashboard" ? "/dashboard" : "/bookings";
  redirect(result === "done" ? `${back}?ok=cancelled` : `${back}?error=not-allowed`);
}
