import "server-only";
import { query } from "@/db";
import type { User } from "@/types/models";

export async function createSession(userId: string, tokenHash: string, expiresAt: Date): Promise<void> {
  await query(
    `INSERT INTO sessions (user_id, token_hash, expires_at) VALUES ($1, $2, $3)`,
    [userId, tokenHash, expiresAt]
  );
}

// Returns the logged-in user for a session token hash, or null if the session
// does not exist or has expired.
export async function findUserByTokenHash(tokenHash: string): Promise<User | null> {
  const rows = await query<User>(
    `SELECT u.id, u.full_name AS "fullName", u.email, u.phone, u.role,
            u.is_verified AS "isVerified", u.created_at AS "createdAt"
     FROM sessions s
     JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = $1 AND s.expires_at > now()`,
    [tokenHash]
  );
  return rows[0] ?? null;
}

export async function deleteSession(tokenHash: string): Promise<void> {
  await query(`DELETE FROM sessions WHERE token_hash = $1`, [tokenHash]);
}
