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

export const settleSchema = z.object({
  bookingId: z.string().regex(/^\d{1,18}$/, "That booking could not be found"),
});
