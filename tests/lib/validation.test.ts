import { describe, expect, it } from "vitest";
import { loginSchema, registerSchema } from "@/lib/validation/auth";

const valid = {
  fullName: "Sita Rai",
  email: "Sita@Test.local",
  phone: "9800000002",
  password: "secret123",
  confirmPassword: "secret123",
};

describe("registerSchema", () => {
  it("accepts valid input and normalises the email", () => {
    const result = registerSchema.safeParse(valid);
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.email).toBe("sita@test.local");
  });

  it("accepts an empty phone number", () => {
    expect(registerSchema.safeParse({ ...valid, phone: "" }).success).toBe(true);
  });

  it("rejects a short password", () => {
    expect(registerSchema.safeParse({ ...valid, password: "short", confirmPassword: "short" }).success).toBe(false);
  });

  it("rejects a password longer than 72 bytes", () => {
    const long = "a".repeat(73);
    expect(registerSchema.safeParse({ ...valid, password: long, confirmPassword: long }).success).toBe(false);
  });

  it("counts bytes, not characters, for the 72 limit", () => {
    const multibyte = "é".repeat(40); // 40 characters but 80 bytes
    expect(registerSchema.safeParse({ ...valid, password: multibyte, confirmPassword: multibyte }).success).toBe(false);
  });

  it("rejects mismatched passwords and reports the confirm field", () => {
    const result = registerSchema.safeParse({ ...valid, confirmPassword: "different1" });
    expect(result.success).toBe(false);
    if (!result.success) expect(result.error.issues[0].path).toEqual(["confirmPassword"]);
  });

  it("rejects an invalid email and an invalid phone", () => {
    expect(registerSchema.safeParse({ ...valid, email: "not-an-email" }).success).toBe(false);
    expect(registerSchema.safeParse({ ...valid, phone: "abc" }).success).toBe(false);
  });
});

describe("loginSchema", () => {
  it("accepts an email and a password", () => {
    expect(loginSchema.safeParse({ email: "a@b.co", password: "x" }).success).toBe(true);
  });

  it("rejects an empty password", () => {
    expect(loginSchema.safeParse({ email: "a@b.co", password: "" }).success).toBe(false);
  });
});
