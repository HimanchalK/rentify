import { beforeEach, describe, expect, it } from "vitest";
import { isUniqueViolation } from "@/db/errors";
import { createUser, findUserByEmail, findUserById } from "@/db/queries/users";
import { resetDb } from "../helpers/db";

beforeEach(resetDb);

const input = { fullName: "Sita Rai", email: "Sita@Test.local", passwordHash: "hash-1" };

describe("user queries", () => {
  it("creates a user, lowercases the email and never returns the password hash", async () => {
    const user = await createUser(input);
    expect(user.email).toBe("sita@test.local");
    expect(user.role).toBe("user");
    expect(user.isVerified).toBe(false);
    expect(user).not.toHaveProperty("passwordHash");
  });

  it("throws a unique violation for a duplicate email, ignoring case", async () => {
    await createUser(input);
    const error = await createUser({ ...input, email: "SITA@test.local" }).catch((e) => e);
    expect(isUniqueViolation(error)).toBe(true);
  });

  it("finds a user by email for login, ignoring case, including the hash", async () => {
    await createUser(input);
    const found = await findUserByEmail("sita@TEST.local");
    expect(found?.fullName).toBe("Sita Rai");
    expect(found?.passwordHash).toBe("hash-1");
  });

  it("returns null for an unknown email or id", async () => {
    expect(await findUserByEmail("nobody@test.local")).toBeNull();
    expect(await findUserById("999999")).toBeNull();
  });

  it("finds a user by id without the password hash", async () => {
    const created = await createUser(input);
    const found = await findUserById(created.id);
    expect(found?.email).toBe("sita@test.local");
    expect(found).not.toHaveProperty("passwordHash");
  });
});
