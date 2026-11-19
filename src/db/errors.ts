// Helpers for recognising specific PostgreSQL errors by their error code.

export function isUniqueViolation(err: unknown): boolean {
  return typeof err === "object" && err !== null && (err as { code?: string }).code === "23505";
}

// 23514 = a CHECK constraint refused the row (for example a refund larger than the deposit).
export function isCheckViolation(err: unknown): boolean {
  return typeof err === "object" && err !== null && (err as { code?: string }).code === "23514";
}
