import { describe, expect, it } from "vitest";
import { MAX_BOOKING_DAYS } from "@/lib/validation/booking";
import { itemSchema, MAX_PRICE_PER_DAY, searchSchema } from "@/lib/validation/item";

const valid = {
  title: "Bosch Drill",
  description: "Cordless",
  categoryId: "3",
  pricePerDay: "300",
  securityDeposit: "2000",
  condition: "good",
  city: "Kathmandu",
};

describe("itemSchema", () => {
  it("accepts valid input and turns the money fields into numbers", () => {
    const result = itemSchema.safeParse(valid);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.pricePerDay).toBe(300);
      expect(result.data.securityDeposit).toBe(2000);
    }
  });

  it("requires a price above zero and a deposit of zero or more", () => {
    expect(itemSchema.safeParse({ ...valid, pricePerDay: "0" }).success).toBe(false);
    expect(itemSchema.safeParse({ ...valid, pricePerDay: "-5" }).success).toBe(false);
    expect(itemSchema.safeParse({ ...valid, securityDeposit: "0" }).success).toBe(true);
    expect(itemSchema.safeParse({ ...valid, securityDeposit: "-1" }).success).toBe(false);
  });

  it("allows at most 2 decimals, so the database never rounds a price to 0", () => {
    expect(itemSchema.safeParse({ ...valid, pricePerDay: "0.001" }).success).toBe(false);
    expect(itemSchema.safeParse({ ...valid, pricePerDay: "99.999" }).success).toBe(false);
    expect(itemSchema.safeParse({ ...valid, pricePerDay: "99.99", securityDeposit: "1500.50" }).success).toBe(true);
    expect(itemSchema.safeParse({ ...valid, securityDeposit: "0.001" }).success).toBe(false);
  });

  it("needs a price of at least 1", () => {
    expect(itemSchema.safeParse({ ...valid, pricePerDay: "0.99" }).success).toBe(false);
    expect(itemSchema.safeParse({ ...valid, pricePerDay: "1" }).success).toBe(true);
  });

  it("caps the price so the longest booking still fits numeric(10,2)", () => {
    expect(itemSchema.safeParse({ ...valid, pricePerDay: String(MAX_PRICE_PER_DAY) }).success).toBe(true);
    expect(itemSchema.safeParse({ ...valid, pricePerDay: String(MAX_PRICE_PER_DAY + 1) }).success).toBe(false);
    expect(MAX_PRICE_PER_DAY * MAX_BOOKING_DAYS).toBeLessThan(99_999_999.99);
  });

  it("rejects a price that is not a number", () => {
    expect(itemSchema.safeParse({ ...valid, pricePerDay: "abc" }).success).toBe(false);
  });

  it("rejects a short title, a missing city and an unknown condition", () => {
    expect(itemSchema.safeParse({ ...valid, title: "ab" }).success).toBe(false);
    expect(itemSchema.safeParse({ ...valid, city: " " }).success).toBe(false);
    expect(itemSchema.safeParse({ ...valid, condition: "broken" }).success).toBe(false);
  });

  it("rejects a category id that is not digits", () => {
    expect(itemSchema.safeParse({ ...valid, categoryId: "3; DROP TABLE items" }).success).toBe(false);
  });
});

describe("searchSchema", () => {
  it("reads the filters from the URL", () => {
    const parsed = searchSchema.parse({ q: "drill", category: "2", minPrice: "100", page: "3" });
    expect(parsed).toMatchObject({ q: "drill", category: "2", minPrice: 100, page: 3 });
  });

  it("drops rubbish values instead of failing, so a broken link still works", () => {
    const parsed = searchSchema.parse({
      category: "abc", minPrice: "not-a-number", from: "yesterday", page: "-4", q: "",
    });
    expect(parsed).toEqual({
      q: undefined, category: undefined, city: undefined, minPrice: undefined,
      maxPrice: undefined, from: undefined, to: undefined, page: undefined,
    });
  });

  it("keeps a valid date and ignores a malformed one", () => {
    expect(searchSchema.parse({ from: "2030-03-10" }).from).toBe("2030-03-10");
    expect(searchSchema.parse({ from: "10/03/2030" }).from).toBeUndefined();
    // Right shape, but PostgreSQL has no such days, so they must not reach the query.
    expect(searchSchema.parse({ from: "2027-02-30" }).from).toBeUndefined();
    expect(searchSchema.parse({ from: "0000-01-01" }).from).toBeUndefined();
  });

  it("treats the empty boxes of a submitted form as 'no filter', not as 0", () => {
    // A GET form sends every field, so an untouched price box arrives as "".
    const parsed = searchSchema.parse({ q: "drill", category: "", city: "", minPrice: "", maxPrice: "", from: "", to: "" });
    expect(parsed.minPrice).toBeUndefined();
    expect(parsed.maxPrice).toBeUndefined();
    expect(parsed.q).toBe("drill");
  });

  it("uses a single date for both ends of the range", () => {
    expect(searchSchema.parse({ from: "2030-03-10" })).toMatchObject({ from: "2030-03-10", to: "2030-03-10" });
    expect(searchSchema.parse({ to: "2030-03-12" })).toMatchObject({ from: "2030-03-12", to: "2030-03-12" });
  });

  it("puts reversed dates and prices back in order", () => {
    expect(searchSchema.parse({ from: "2030-03-12", to: "2030-03-10" })).toMatchObject({ from: "2030-03-10", to: "2030-03-12" });
    expect(searchSchema.parse({ minPrice: "900", maxPrice: "100" })).toMatchObject({ minPrice: 100, maxPrice: 900 });
  });
});
