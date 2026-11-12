import { beforeEach, describe, expect, it } from "vitest";
import { query } from "@/db";
import { createSession, deleteSession, findUserByTokenHash } from "@/db/queries/sessions";
import { createUser } from "@/db/queries/users";
import { resetDb } from "../helpers/db";

beforeEach(resetDb);

const inOneHour = () => new Date(Date.now() + 60 * 60 * 1000);
const anHourAgo = () => new Date(Date.now() - 60 * 60 * 1000);

async function newUser() {
  return createUser({ fullName: "Sita Rai", email: "sita@test.local", passwordHash: "h" });
}

describe("session queries", () => {
  it("finds the user for a valid session", async () => {
    const user = await newUser();
    await createSession(user.id, "hash-abc", inOneHour());
    const found = await findUserByTokenHash("hash-abc");
    expect(found?.id).toBe(user.id);
    expect(found?.email).toBe("sita@test.local");
  });

  it("returns null for an expired session", async () => {
    const user = await newUser();
    await createSession(user.id, "hash-old", anHourAgo());
    expect(await findUserByTokenHash("hash-old")).toBeNull();
  });

  it("returns null for an unknown token", async () => {
    expect(await findUserByTokenHash("does-not-exist")).toBeNull();
  });

  it("deletes a session (logout)", async () => {
    const user = await newUser();
    await createSession(user.id, "hash-abc", inOneHour());
    await deleteSession("hash-abc");
    expect(await findUserByTokenHash("hash-abc")).toBeNull();
  });

  it("removes a user's sessions when the user is deleted (ON DELETE CASCADE)", async () => {
    const user = await newUser();
    await createSession(user.id, "hash-abc", inOneHour());
    await query("DELETE FROM users WHERE id = $1", [user.id]);
    const rows = await query("SELECT 1 FROM sessions WHERE token_hash = $1", ["hash-abc"]);
    expect(rows).toHaveLength(0);
  });
});
