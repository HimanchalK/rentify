import { z } from "zod";
import { idWithMessage } from "@/lib/validation/id";

// REV-1: a rating from 1 to 5 (whole stars) and an optional, length-limited comment.
// Who may review which booking (BR-13) is checked by the database query, not here.
export const reviewSchema = z.object({
  bookingId: idWithMessage("That booking could not be found"),
  rating: z.coerce.number().int("Pick 1 to 5 stars").min(1, "Pick 1 to 5 stars").max(5, "Pick 1 to 5 stars"),
  comment: z.string().trim().max(1000, "Keep the comment under 1000 characters").default(""),
});
