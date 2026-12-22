// Helpers for recognising specific PostgreSQL errors by their error code.

export function isUniqueViolation(err: unknown): boolean {
  return typeof err === "object" && err !== null && (err as { code?: string }).code === "23505";
}

// A row that other rows still point to cannot be deleted (ON DELETE RESTRICT).
// PostgreSQL reports this as 23503 or 23001, depending on its version.
export function isDeleteBlocked(err: unknown): boolean {
  if (typeof err !== "object" || err === null) return false;
  const code = (err as { code?: string }).code;
  return code === "23503" || code === "23001";
}

// 23514 = a CHECK constraint refused the row (for example a refund larger than the deposit).
export function isCheckViolation(err: unknown): boolean {
  return typeof err === "object" && err !== null && (err as { code?: string }).code === "23514";
}
