import "server-only";
import bcrypt from "bcryptjs";

// Cost factor: each +1 doubles the work. 10 is a sensible default.
const COST = 10;

// bcrypt adds a random salt itself, so hashing the same password twice gives different hashes.
export function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, COST);
}

export function verifyPassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}

// A valid bcrypt hash of a random password nobody knows. Login compares against it when
// the email does not exist, so both cases take the same time and an attacker cannot
// tell which emails have accounts.
export const DUMMY_PASSWORD_HASH =
  "$2b$10$vgJcDDnplTaMLnEpRNumgubeH47rw/FmK.JVeP6.O0HNj/TKe20ru";
