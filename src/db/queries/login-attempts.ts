import "server-only";
import { query } from "@/db";

// AUTH-2: 5 wrong passwords in a row lock an email for 15 minutes.

// Emails arrive lower-cased from loginSchema, so "SITA@..." and "sita@..." share one row.
export async function isLoginLocked(email: string): Promise<boolean> {
  const rows = await query(
    `SELECT 1 FROM login_attempts
     WHERE email = $1 AND failed_count >= 5 AND last_failed_at > now() - interval '15 minutes'`,
    [email]
  );
  return rows.length > 0;
}

// The first failure adds a row, later ones add 1 to it. After 15 quiet minutes the count
// starts again at 1.
export async function recordFailedLogin(email: string): Promise<void> {
  await query(
    `INSERT INTO login_attempts AS a (email, failed_count) VALUES ($1, 1)
     ON CONFLICT (email) DO UPDATE
     SET failed_count = CASE WHEN a.last_failed_at > now() - interval '15 minutes'
                             THEN a.failed_count + 1 ELSE 1 END,
         last_failed_at = now()`,
    [email]
  );
}

export async function clearFailedLogins(email: string): Promise<void> {
  await query(`DELETE FROM login_attempts WHERE email = $1`, [email]);
}
