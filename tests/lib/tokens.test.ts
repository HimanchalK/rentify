import { describe, expect, it } from "vitest";
import { generateSessionToken, hashSessionToken } from "@/lib/auth/tokens";

describe("session tokens", () => {
  it("generates a different long random token each time", () => {
    const a = generateSessionToken();
    const b = generateSessionToken();
    expect(a).not.toBe(b);
    expect(a.length).toBeGreaterThanOrEqual(40);
  });

  it("hashes deterministically, and the hash is not the token", () => {
    const token = generateSessionToken();
    const hash = hashSessionToken(token);
    expect(hashSessionToken(token)).toBe(hash);
    expect(hash).not.toBe(token);
    expect(hash).toMatch(/^[0-9a-f]{64}$/); // SHA-256 as hex
  });
});
