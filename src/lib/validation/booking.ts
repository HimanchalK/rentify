import { z } from "zod";
import { todayISO } from "@/lib/dates";

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a date");

export const bookingRequestSchema = z
  .object({
    itemId: z.string().regex(/^\d{1,18}$/, "That item could not be found"),
    startDate: isoDate,
    endDate: isoDate,
  })
  // BR-3: both dates inclusive, end on or after start, and no booking in the past.
  .refine((d) => d.endDate >= d.startDate, {
    path: ["endDate"],
    message: "The end date must be on or after the start date",
  })
  .refine((d) => d.startDate >= todayISO(), {
    path: ["startDate"],
    message: "The start date cannot be in the past",
  });

const bookingId = z.string().regex(/^\d{1,18}$/, "That booking could not be found");

// For buttons that only send a booking id (approve, reject, hand over, cancel).
export const bookingIdSchema = z.object({ bookingId });

// RET-1: the owner settles a return. The amount stays a string ("1500.50") all the way to
// PostgreSQL's numeric type, so money never passes through a JavaScript float. Whether it
// fits the deposit (BR-12) is checked by the database, which knows the real amount.
export const returnSettlementSchema = z.object({
  bookingId,
  returnNote: z.string().trim()
    .min(3, "Describe the condition the item came back in")
    .max(500, "Keep the note under 500 characters"),
  refundAmount: z.string().trim()
    .regex(/^\d{1,8}(\.\d{1,2})?$/, "Enter an amount like 1500 or 1500.50"),
  reason: z.string().trim().max(500, "Keep the reason under 500 characters").default(""),
});
