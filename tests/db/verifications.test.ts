import { beforeEach, describe, expect, it } from "vitest";
import { query } from "@/db";
import { isUniqueViolation } from "@/db/errors";
import {
  createVerificationRequest,
  findLatestRequestForUser,
  listPendingRequests,
  reviewRequest,
} from "@/db/queries/verifications";
import { approveVerification, rejectVerification } from "@/services/verification-service";
import { resetDb } from "../helpers/db";
import { createUser } from "../helpers/factories";

beforeEach(resetDb);

async function setup() {
  const userId = await createUser({ verified: false });
  const adminId = await createUser({ role: "admin" });
  const request = await createVerificationRequest({
    userId,
    documentType: "passport",
    documentPath: "abc.png",
  });
  return { userId, adminId, request };
}

async function isVerified(userId: string) {
  const rows = await query<{ is_verified: boolean }>("SELECT is_verified FROM users WHERE id = $1", [userId]);
  return rows[0].is_verified;
}

describe("verification requests", () => {
  it("creates a pending request that the applicant can see", async () => {
    const { userId, request } = await setup();
    expect(request.status).toBe("pending");
    expect((await findLatestRequestForUser(userId))?.id).toBe(request.id);
  });

  it("allows only one pending request per user", async () => {
    const { userId } = await setup();
    const error = await createVerificationRequest({
      userId,
      documentType: "passport",
      documentPath: "second.png",
    }).catch((e) => e);
    expect(isUniqueViolation(error)).toBe(true);
  });

  it("lists pending requests with the applicant's name and email", async () => {
    const { userId } = await setup();
    const pending = await listPendingRequests();
    expect(pending).toHaveLength(1);
    expect(pending[0].userId).toBe(userId);
    expect(pending[0].userEmail).toContain("@test.local");
  });

  it("reviewRequest only works on a pending request (no double review)", async () => {
    const { adminId, request } = await setup();
    expect(await reviewRequest(request.id, "approved", adminId, null)).not.toBeNull();
    expect(await reviewRequest(request.id, "rejected", adminId, "too late")).toBeNull();
  });
});

describe("approving a verification (transaction)", () => {
  it("marks the request approved and the user verified together", async () => {
    const { userId, adminId, request } = await setup();
    expect(await approveVerification(request.id, adminId)).toBe(true);
    expect(await isVerified(userId)).toBe(true);
    expect((await findLatestRequestForUser(userId))?.status).toBe("approved");
    expect(await listPendingRequests()).toHaveLength(0);
  });

  it("returns false for an already reviewed request and changes nothing", async () => {
    const { userId, adminId, request } = await setup();
    await rejectVerification(request.id, adminId, "Blurry photo");
    expect(await approveVerification(request.id, adminId)).toBe(false);
    expect(await isVerified(userId)).toBe(false);
    expect((await findLatestRequestForUser(userId))?.status).toBe("rejected");
  });
});

describe("rejecting a verification", () => {
  it("stores the admin's note and leaves the user unverified", async () => {
    const { userId, adminId, request } = await setup();
    expect(await rejectVerification(request.id, adminId, "Photo is blurry")).toBe(true);
    const latest = await findLatestRequestForUser(userId);
    expect(latest?.status).toBe("rejected");
    expect(latest?.adminNote).toBe("Photo is blurry");
    expect(await isVerified(userId)).toBe(false);
  });

  it("lets the user submit a new request after a rejection", async () => {
    const { userId, adminId, request } = await setup();
    await rejectVerification(request.id, adminId, "Photo is blurry");
    const again = await createVerificationRequest({
      userId,
      documentType: "citizenship",
      documentPath: "new.png",
    });
    expect(again.status).toBe("pending");
    expect((await findLatestRequestForUser(userId))?.id).toBe(again.id);
  });
});
