"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { isDateClash, isUniqueViolation } from "@/db/errors";
import { createBooking, hasClashingBooking } from "@/db/queries/bookings";
import { findItemById } from "@/db/queries/items";
import { createReview } from "@/db/queries/reviews";
import { requireUser, requireVerified } from "@/lib/auth/guards";
import { totalPrice } from "@/lib/dates";
import { bookingRequestSchema } from "@/lib/validation/booking";
import { parseForm } from "@/lib/validation/form";
import { idSchema } from "@/lib/validation/id";
import { reviewSchema } from "@/lib/validation/review";
import { cancelBooking } from "@/services/booking-service";
import type { FormState } from "@/types/forms";

export async function requestBookingAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireVerified(); // BR-1: only verified users may book

  const form = parseForm(bookingRequestSchema, formData, ["startDate", "endDate"]);
  if (form.failed) return form.failed;

  const { values } = form;
  const { itemId, startDate, endDate } = form.data;
  const item = await findItemById(itemId);
  if (!item || !item.isActive) return { error: "That item is not available.", values };

  // BR-2: you cannot rent your own item.
  if (item.ownerId === user.id) return { error: "This is your own item.", values };

  // Checked here for a clear message; the database enforces it as well (BR-6).
  if (await hasClashingBooking(itemId, startDate, endDate)) {
    return { error: "Those dates are already booked. Try different dates.", values };
  }

  // BR-4: the price is worked out now and stored on the booking.
  // BR-2 is checked again by the INSERT itself, in case the item changed in the meantime.
  let created;
  try {
    created = await createBooking({
      itemId,
      renterId: user.id,
      startDate,
      endDate,
      totalPrice: totalPrice(item.pricePerDay, startDate, endDate),
    });
  } catch (err) {
    // BR-18: the database refuses a second waiting request for overlapping dates.
    if (isDateClash(err)) {
      return { error: "You already asked for this item on these dates. Cancel that request first to change it.", values };
    }
    throw err;
  }
  if (!created) return { error: "That item is not available.", values };

  revalidatePath("/bookings");
  redirect("/bookings?ok=requested");
}

export async function cancelBookingAction(formData: FormData): Promise<void> {
  const user = await requireUser();

  const parsed = idSchema.safeParse(formData.get("bookingId"));
  if (!parsed.success) redirect("/bookings?error=unknown");

  const result = await cancelBooking(parsed.data, user.id);
  revalidatePath("/bookings");
  revalidatePath("/dashboard");

  const back = formData.get("back") === "dashboard" ? "/dashboard" : "/bookings";
  redirect(result === "done" ? `${back}?ok=cancelled` : `${back}?error=not-allowed`);
}

// REV-1: the renter or the owner reviews the other person after a completed booking.
export async function reviewBookingAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();

  const form = parseForm(reviewSchema, formData, ["rating", "comment"]);
  if (form.failed) return form.failed;
  const { data, values } = form;

  let created;
  try {
    // BR-13 (completed booking, reviewer took part) is checked inside the INSERT itself.
    created = await createReview({ ...data, reviewerId: user.id });
  } catch (err) {
    if (isUniqueViolation(err)) return { error: "You have already reviewed this booking.", values };
    throw err;
  }
  if (!created) return { error: "You can only review a completed booking you took part in.", values };

  revalidatePath(`/bookings/${data.bookingId}`);
  redirect(`/bookings/${data.bookingId}?ok=reviewed`);
}
