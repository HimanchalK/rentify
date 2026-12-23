import { describe, expect, it } from "vitest";
import { bookingRequestSchema, returnSettlementSchema } from "@/lib/validation/booking";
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

  it("rejects dates that look right but do not exist", () => {
    expect(bookingRequestSchema.safeParse({ ...valid, startDate: "2027-02-30", endDate: "2027-03-02" }).success).toBe(false);
  });

  it("allows at most 90 days, counting both ends", () => {
    expect(bookingRequestSchema.safeParse({ ...valid, startDate: future(1), endDate: future(90) }).success).toBe(true);
    const result = bookingRequestSchema.safeParse({ ...valid, startDate: future(1), endDate: future(91) });
    expect(result.success).toBe(false);
    if (!result.success) expect(result.error.issues[0].path).toEqual(["endDate"]);
  });

  it("rejects malformed dates and a non-numeric item id", () => {
    expect(bookingRequestSchema.safeParse({ ...valid, startDate: "01/12/2026" }).success).toBe(false);
    expect(bookingRequestSchema.safeParse({ ...valid, itemId: "5 OR 1=1" }).success).toBe(false);
  });
});

describe("returnSettlementSchema (RET-1)", () => {
  const ok = { bookingId: "7", returnNote: "All parts returned.", refundAmount: "2000", reason: "" };
  const parse = (extra: Record<string, string>) => returnSettlementSchema.safeParse({ ...ok, ...extra });

  it("accepts whole and two-decimal amounts, keeping them as text", () => {
    expect(parse({}).success).toBe(true);
    const result = parse({ refundAmount: "1500.50" });
    expect(result.success && result.data.refundAmount).toBe("1500.50");
  });

  it("rejects negative, over-precise and non-numeric amounts", () => {
    for (const refundAmount of ["-1", "10.555", "abc", "", "1e3"]) {
      expect(parse({ refundAmount }).success).toBe(false);
    }
  });

  it("requires a condition note", () => {
    expect(parse({ returnNote: "  " }).success).toBe(false);
  });

  it("limits the note and the reason to 500 characters", () => {
    expect(parse({ returnNote: "x".repeat(501) }).success).toBe(false);
    expect(parse({ reason: "x".repeat(501) }).success).toBe(false);
  });
});
