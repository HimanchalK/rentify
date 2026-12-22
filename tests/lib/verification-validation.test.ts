import { describe, expect, it } from "vitest";
import { idSchema } from "@/lib/validation/id";
import { rejectionSchema, submitVerificationSchema } from "@/lib/validation/verification";

describe("verification validation", () => {
  it("accepts a known document type and rejects an unknown one", () => {
    expect(submitVerificationSchema.safeParse({ documentType: "passport" }).success).toBe(true);
    expect(submitVerificationSchema.safeParse({ documentType: "library_card" }).success).toBe(false);
    expect(submitVerificationSchema.safeParse({}).success).toBe(false);
  });

  it("requires a short reason when rejecting", () => {
    expect(rejectionSchema.safeParse({ note: "Blurry photo" }).success).toBe(true);
    expect(rejectionSchema.safeParse({ note: "  " }).success).toBe(false);
    expect(rejectionSchema.safeParse({ note: "x".repeat(501) }).success).toBe(false);
  });

  it("only accepts digit strings as ids", () => {
    expect(idSchema.safeParse("42").success).toBe(true);
    expect(idSchema.safeParse("42; DROP TABLE users").success).toBe(false);
    expect(idSchema.safeParse("abc").success).toBe(false);
    expect(idSchema.safeParse("").success).toBe(false);
  });
});
