import { describe, expect, it } from "vitest";
import { itemSchema, searchSchema } from "@/lib/validation/item";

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
  });
});
