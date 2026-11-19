import "server-only";
import { db as defaultDb, query, type Db } from "@/db";
import type { DocumentType, PendingVerification, VerificationRequest } from "@/types/models";

const COLUMNS = `id, user_id AS "userId", document_type AS "documentType",
  document_path AS "documentPath", status, admin_note AS "adminNote",
  submitted_at AS "submittedAt", reviewed_at AS "reviewedAt"`;

// Throws a unique-violation error if the user already has a pending request.
export async function createVerificationRequest(input: {
  userId: string;
  documentType: DocumentType;
  documentPath: string; // file name inside storage/verification
}): Promise<VerificationRequest> {
  const rows = await query<VerificationRequest>(
    `INSERT INTO verification_requests (user_id, document_type, document_path)
     VALUES ($1, $2, $3)
     RETURNING ${COLUMNS}`,
    [input.userId, input.documentType, input.documentPath]
  );
  return rows[0];
}

export async function findRequestById(id: string): Promise<VerificationRequest | null> {
  const rows = await query<VerificationRequest>(
    `SELECT ${COLUMNS} FROM verification_requests WHERE id = $1`,
    [id]
  );
  return rows[0] ?? null;
}

// The user's most recent request (any status), or null if they never submitted one.
export async function findLatestRequestForUser(userId: string): Promise<VerificationRequest | null> {
  const rows = await query<VerificationRequest>(
    `SELECT ${COLUMNS}
     FROM verification_requests
     WHERE user_id = $1
     ORDER BY submitted_at DESC, id DESC
     LIMIT 1`,
    [userId]
  );
  return rows[0] ?? null;
}

// Requests waiting for an admin, oldest first, with the applicant's name and email.
export async function listPendingRequests(): Promise<PendingVerification[]> {
  return query<PendingVerification>(
    `SELECT v.id, v.user_id AS "userId", v.document_type AS "documentType",
            v.document_path AS "documentPath", v.status, v.admin_note AS "adminNote",
            v.submitted_at AS "submittedAt", v.reviewed_at AS "reviewedAt",
            u.full_name AS "userFullName", u.email AS "userEmail"
     FROM verification_requests v
     JOIN users u ON u.id = v.user_id
     WHERE v.status = 'pending'
     ORDER BY v.submitted_at, v.id`
  );
}

// Marks a PENDING request as approved or rejected and returns the applicant's id.
// Returns null when the request does not exist or was already reviewed, because the
// UPDATE only matches rows that are still pending. That makes a double review impossible,
// even if two admins click at the same moment.
export async function reviewRequest(
  requestId: string,
  decision: "approved" | "rejected",
  adminId: string,
  adminNote: string | null,
  db: Db = defaultDb
): Promise<{ userId: string } | null> {
  const rows = await db.query<{ userId: string }>(
    `UPDATE verification_requests
     SET status = $2, admin_id = $3, admin_note = $4, reviewed_at = now()
     WHERE id = $1 AND status = 'pending'
     RETURNING user_id AS "userId"`,
    [requestId, decision, adminId, adminNote]
  );
  return rows[0] ?? null;
}
