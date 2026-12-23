// Helpers for recognising specific PostgreSQL errors by their error code.
const hasCode = (err: unknown, ...codes: string[]) =>
  codes.includes((err as { code?: string } | null | undefined)?.code ?? "");

// 23505 = a UNIQUE rule refused the row (for example an email that already has an account).
export const isUniqueViolation = (err: unknown) => hasCode(err, "23505");

// A row that other rows still point to cannot be deleted (ON DELETE RESTRICT).
// PostgreSQL reports this as 23503 or 23001, depending on its version.
export const isDeleteBlocked = (err: unknown) => hasCode(err, "23503", "23001");

// 23514 = a CHECK constraint refused the row (for example a refund larger than the deposit).
export const isCheckViolation = (err: unknown) => hasCode(err, "23514");

// 23P01 = an exclusion constraint refused overlapping dates. When approving, that is another
// approved booking (BR-6); when requesting, it is the renter's own earlier request (BR-18).
export const isDateClash = (err: unknown) => hasCode(err, "23P01");
