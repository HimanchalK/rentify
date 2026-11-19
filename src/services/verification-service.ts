import "server-only";
import { withTransaction } from "@/db";
import { reviewRequest } from "@/db/queries/verifications";
import { setUserVerified } from "@/db/queries/users";

// Approving touches two tables (the request and the user), so it runs as one transaction:
// either both change or neither does. Returns false if the request was not pending.
export async function approveVerification(requestId: string, adminId: string): Promise<boolean> {
  return withTransaction(async (tx) => {
    const reviewed = await reviewRequest(requestId, "approved", adminId, null, tx);
    if (!reviewed) return false;
    await setUserVerified(reviewed.userId, true, tx);
    return true;
  });
}

// Rejecting only changes the request, so no transaction is needed.
export async function rejectVerification(requestId: string, adminId: string, note: string): Promise<boolean> {
  const reviewed = await reviewRequest(requestId, "rejected", adminId, note);
  return reviewed !== null;
}
