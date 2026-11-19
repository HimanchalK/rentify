import "server-only";
import { db as defaultDb, query, type Db } from "@/db";
import type { User, UserWithPassword } from "@/types/models";

// A fixed column list (no user input), with snake_case columns renamed to camelCase.
const USER_COLUMNS = `id, full_name AS "fullName", email, phone, role,
  is_verified AS "isVerified", created_at AS "createdAt"`;

// Throws a unique-violation error if the email already exists (check with isUniqueViolation).
export async function createUser(input: {
  fullName: string;
  email: string;
  passwordHash: string;
  phone?: string | null;
}): Promise<User> {
  const rows = await query<User>(
    `INSERT INTO users (full_name, email, password_hash, phone)
     VALUES ($1, $2, $3, $4)
     RETURNING ${USER_COLUMNS}`,
    [input.fullName.trim(), input.email.trim().toLowerCase(), input.passwordHash, input.phone ?? null]
  );
  return rows[0];
}

// For login only: includes the password hash.
export async function findUserByEmail(email: string): Promise<UserWithPassword | null> {
  const rows = await query<UserWithPassword>(
    `SELECT ${USER_COLUMNS}, password_hash AS "passwordHash"
     FROM users
     WHERE lower(email) = lower($1)`,
    [email.trim()]
  );
  return rows[0] ?? null;
}

export async function findUserById(id: string): Promise<User | null> {
  const rows = await query<User>(`SELECT ${USER_COLUMNS} FROM users WHERE id = $1`, [id]);
  return rows[0] ?? null;
}
// Used inside the approval transaction (pass the transaction as `db`).
export async function setUserVerified(
  userId: string,
  isVerified: boolean,
  db: Db = defaultDb
): Promise<void> {
  await db.query(`UPDATE users SET is_verified = $2 WHERE id = $1`, [userId, isVerified]);
}