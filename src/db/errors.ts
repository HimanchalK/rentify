// Helpers for recognising specific PostgreSQL errors by their error code.

export function isUniqueViolation(err: unknown): boolean {
  return typeof err === "object" && err !== null && (err as { code?: string }).code === "23505";
}
