import "server-only";
import { createHash, randomBytes } from "node:crypto";

export const SESSION_DURATION_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

// The raw token goes to the browser (in a cookie). It is random and unguessable.
export function generateSessionToken(): string {
  return randomBytes(32).toString("base64url");
}

// Only this hash is stored in the database, so a leaked database cannot be used to log in.
// SHA-256 is fine here (unlike for passwords) because the token is already long and random.
export function hashSessionToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}
