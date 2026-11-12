import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { createSession, deleteSession, findUserByTokenHash } from "@/db/queries/sessions";
import type { User } from "@/types/models";
import { SESSION_COOKIE } from "./constants";
import { generateSessionToken, hashSessionToken, SESSION_DURATION_MS } from "./tokens";

// Log a user in: store the token HASH in the database, give the browser the real token.
export async function startSession(userId: string): Promise<void> {
  const token = generateSessionToken();
  const expiresAt = new Date(Date.now() + SESSION_DURATION_MS);
  await createSession(userId, hashSessionToken(token), expiresAt);

  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true, // JavaScript in the page cannot read it
    sameSite: "lax", // not sent on cross-site POSTs
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });
}

// The logged-in user for this request, or null. cache() makes it run once per request.
export const getCurrentUser = cache(async (): Promise<User | null> => {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  return findUserByTokenHash(hashSessionToken(token));
});

export async function endSession(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await deleteSession(hashSessionToken(token));
  jar.delete(SESSION_COOKIE);
}
