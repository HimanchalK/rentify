import { beforeEach, describe, expect, it, vi } from "vitest";

// The login action and the guards normally talk to the browser (cookies) and to Next.js
// (redirect). Tests have neither, so vi.mock swaps those two pieces for stand-ins.
// Everything else (Zod, bcrypt, the database query) is the real code.
vi.mock("next/navigation", () => ({
  redirect: vi.fn((url: string) => { throw new Error(`REDIRECT ${url}`); }),
  notFound: vi.fn(() => { throw new Error("NOT FOUND"); }),
}));
vi.mock("@/lib/auth/session", () => ({
  getCurrentUser: vi.fn(),
  startSession: vi.fn(),
}));

import { requestBookingAction } from "@/app/bookings/actions";
import { createItemAction } from "@/app/items/actions";
import { loginAction } from "@/app/(auth)/login/actions";
import { query } from "@/db";
import { createUser } from "@/db/queries/users";
import { hashPassword } from "@/lib/auth/password";
import { requireRole, requireVerified } from "@/lib/auth/guards";
import { getCurrentUser, startSession } from "@/lib/auth/session";
import type { User } from "@/types/models";
import { resetDb } from "../helpers/db";

beforeEach(async () => {
  await resetDb();
  vi.clearAllMocks();
});

const form = (fields: Record<string, string>) => {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
};

describe("login (AUTH-2)", () => {
  beforeEach(async () => {
    await createUser({ fullName: "Sita", email: "sita@test.local", passwordHash: await hashPassword("correct-pass") });
  });

  it("gives the same message for a wrong password and an unknown email", async () => {
    const wrongPassword = await loginAction({}, form({ email: "sita@test.local", password: "wrong-pass" }));
    const unknownEmail = await loginAction({}, form({ email: "nobody@test.local", password: "correct-pass" }));

    expect(wrongPassword.error).toBe("Incorrect email or password.");
    expect(unknownEmail.error).toBe(wrongPassword.error);
    expect(startSession).not.toHaveBeenCalled();
  });

  it("starts a session for the right password", async () => {
    await expect(loginAction({}, form({ email: "sita@test.local", password: "correct-pass" })))
      .rejects.toThrow("REDIRECT /");
    expect(startSession).toHaveBeenCalledOnce();
  });

  const login = (email: string, password: string) => loginAction({}, form({ email, password }));
  const failTimes = async (times: number, email: string) => {
    for (let i = 0; i < times; i++) await login(email, "wrong-pass");
  };

  it("locks an email after 5 wrong passwords, even for the right one (AUTH-2)", async () => {
    await failTimes(5, "sita@test.local");
    expect((await login("SITA@test.local", "correct-pass")).error).toContain("Too many");
    expect(startSession).not.toHaveBeenCalled();
  });

  it("locks an unknown email the same way, so the lock does not reveal who has an account", async () => {
    await failTimes(5, "nobody@test.local");
    expect((await login("nobody@test.local", "x")).error).toContain("Too many");
  });

  it("lets them in again after 15 minutes", async () => {
    await failTimes(5, "sita@test.local");
    await query("UPDATE login_attempts SET last_failed_at = now() - interval '16 minutes'");
    await expect(login("sita@test.local", "correct-pass")).rejects.toThrow("REDIRECT /");
  });

  it("starts counting again after a successful login", async () => {
    await failTimes(4, "sita@test.local");
    await expect(login("sita@test.local", "correct-pass")).rejects.toThrow("REDIRECT /");
    await failTimes(4, "sita@test.local");
    await expect(login("sita@test.local", "correct-pass")).rejects.toThrow("REDIRECT /");
  });
});

describe("guards (BR-1, AUTH-3)", () => {
  const user = (overrides: Partial<User>): User => ({
    id: "1", fullName: "Test", email: "t@test.local", phone: null,
    role: "user", isVerified: true, createdAt: new Date(), ...overrides,
  });

  it("sends an unverified user to the verify page, even if the UI was bypassed", async () => {
    vi.mocked(getCurrentUser).mockResolvedValue(user({ isVerified: false }));
    await expect(requireVerified()).rejects.toThrow("REDIRECT /profile/verify?required=1");
  });

  it("lets a verified user through", async () => {
    vi.mocked(getCurrentUser).mockResolvedValue(user({ isVerified: true }));
    await expect(requireVerified()).resolves.toMatchObject({ id: "1" });
  });

  it("keeps admins out of listing and booking, even if the UI was bypassed", async () => {
    vi.mocked(getCurrentUser).mockResolvedValue(user({ role: "admin", isVerified: true }));
    await expect(createItemAction({}, form({}))).rejects.toThrow("REDIRECT /admin");
    await expect(requestBookingAction({}, form({}))).rejects.toThrow("REDIRECT /admin");
  });

  it("sends a visitor to the login page", async () => {
    vi.mocked(getCurrentUser).mockResolvedValue(null);
    await expect(requireVerified()).rejects.toThrow("REDIRECT /login");
  });

  it("hides admin pages from normal users with a 404", async () => {
    vi.mocked(getCurrentUser).mockResolvedValue(user({ role: "user" }));
    await expect(requireRole("admin")).rejects.toThrow("NOT FOUND");
  });
});
