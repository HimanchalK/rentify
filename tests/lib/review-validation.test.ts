import { describe, expect, it } from "vitest";
import { reviewSchema } from "@/lib/validation/review";

const ok = { bookingId: "3", rating: "4", comment: "" };
const parse = (extra: Record<string, string>) => reviewSchema.safeParse({ ...ok, ...extra });

describe("reviewSchema (REV-1)", () => {
  it("accepts a whole rating from 1 to 5, with or without a comment", () => {
    for (const rating of ["1", "3", "5"]) expect(parse({ rating }).success).toBe(true);
    const result = parse({ comment: "  Nice  " });
    expect(result.success && result.data).toMatchObject({ rating: 4, comment: "Nice" });
  });

  it("rejects ratings outside 1 to 5, decimals and text", () => {
    for (const rating of ["0", "6", "4.5", "five", ""]) expect(parse({ rating }).success).toBe(false);
  });

  it("limits the comment to 1000 characters", () => {
    expect(parse({ comment: "x".repeat(1001) }).success).toBe(false);
  });
});
