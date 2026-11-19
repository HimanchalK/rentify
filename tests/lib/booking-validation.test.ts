import { describe, expect, it } from "vitest";
import { bookingRequestSchema } from "@/lib/validation/booking";
import { daysFromToday, todayISO } from "@/lib/dates";

const future = daysFromToday;

const valid = { itemId: "5", startDate: future(3), endDate: future(6) };

describe("bookingRequestSchema (BR-3)", () => {
  it("accepts a future range", () => {
    expect(bookingRequestSchema.safeParse(valid).success).toBe(true);
  });

  it("accepts a single day, and today as the start", () => {
    expect(bookingRequestSchema.safeParse({ ...valid, startDate: future(3), endDate: future(3) }).success).toBe(true);
    expect(bookingRequestSchema.safeParse({ ...valid, startDate: todayISO(), endDate: future(1) }).success).toBe(true);
  });

  it("rejects an end date before the start date", () => {
    const result = bookingRequestSchema.safeParse({ ...valid, startDate: future(6), endDate: future(3) });
    expect(result.success).toBe(false);
    if (!result.success) expect(result.error.issues[0].path).toEqual(["endDate"]);
  });

  it("rejects a start date in the past", () => {
    const result = bookingRequestSchema.safeParse({ ...valid, startDate: future(-1), endDate: future(3) });
    expect(result.success).toBe(false);
    if (!result.success) expect(result.error.issues[0].path).toEqual(["startDate"]);
  });

  it("rejects malformed dates and a non-numeric item id", () => {
    expect(bookingRequestSchema.safeParse({ ...valid, startDate: "01/12/2026" }).success).toBe(false);
    expect(bookingRequestSchema.safeParse({ ...valid, itemId: "5 OR 1=1" }).success).toBe(false);
  });
});
