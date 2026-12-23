import { z } from "zod";
import { countDays, todayISO } from "@/lib/dates";
import { idWithMessage } from "@/lib/validation/id";

// z.iso.date() also checks the calendar, so 2027-02-30 is refused here and not by the database.
const isoDate = z.iso.date("Choose a date");

export const MAX_BOOKING_DAYS = 90;

export const bookingRequestSchema = z
  .object({
    itemId: idWithMessage("That item could not be found"),
    startDate: isoDate,
    endDate: isoDate,
  })
  // BR-3: both dates inclusive, end on or after start, at most 90 days, and not in the past.
  .refine((d) => d.endDate >= d.startDate, {
    path: ["endDate"],
    message: "The end date must be on or after the start date",
  })
  .refine((d) => countDays(d.startDate, d.endDate) <= MAX_BOOKING_DAYS, {
    path: ["endDate"],
    message: `A booking can be at most ${MAX_BOOKING_DAYS} days`,
  })
  .refine((d) => d.startDate >= todayISO(), {
    path: ["startDate"],
    message: "The start date cannot be in the past",
  });

// RET-1: the owner settles a return. The amount stays a string ("1500.50") all the way to
// PostgreSQL's numeric type, so money never passes through a JavaScript float. Whether it
// fits the deposit (BR-12) is checked by the database, which knows the real amount.
export const returnSettlementSchema = z.object({
  bookingId: idWithMessage("That booking could not be found"),
  returnNote: z.string().trim()
    .min(3, "Describe the condition the item came back in")
    .max(500, "Keep the note under 500 characters"),
  refundAmount: z.string().trim()
    .regex(/^\d{1,8}(\.\d{1,2})?$/, "Enter an amount like 1500 or 1500.50"),
  reason: z.string().trim().max(500, "Keep the reason under 500 characters").default(""),
});
