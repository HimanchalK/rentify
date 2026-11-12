import { describe, expect, it } from "vitest";
import { DUMMY_PASSWORD_HASH, hashPassword, verifyPassword } from "@/lib/auth/password";

describe("password hashing (bcrypt)", () => {
  it("never stores the plain password in the hash", async () => {
    const hash = await hashPassword("secret123");
    expect(hash).not.toContain("secret123");
    expect(hash.startsWith("$2")).toBe(true); // bcrypt format
  });

  it("accepts the right password and rejects a wrong one", async () => {
    const hash = await hashPassword("secret123");
    expect(await verifyPassword("secret123", hash)).toBe(true);
    expect(await verifyPassword("Secret123", hash)).toBe(false);
  });

  it("gives a different hash each time (random salt)", async () => {
    const a = await hashPassword("secret123");
    const b = await hashPassword("secret123");
    expect(a).not.toBe(b);
  });

  it("has a valid dummy hash that never matches a real password", async () => {
    expect(await verifyPassword("anything", DUMMY_PASSWORD_HASH)).toBe(false);
  });
});
