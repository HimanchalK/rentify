"use server";

import { redirect } from "next/navigation";
import { clearFailedLogins, isLoginLocked, recordFailedLogin } from "@/db/queries/login-attempts";
import { findUserByEmail } from "@/db/queries/users";
import { DUMMY_PASSWORD_HASH, verifyPassword } from "@/lib/auth/password";
import { startSession } from "@/lib/auth/session";
import { loginSchema } from "@/lib/validation/auth";
import type { FormState } from "@/types/forms";

export async function loginAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const raw = Object.fromEntries(formData) as Record<string, string>;
  const values = { email: raw.email ?? "" };

  const parsed = loginSchema.safeParse(raw);
  if (!parsed.success) {
    return { error: "Enter a valid email and your password.", values };
  }

  const { email, password } = parsed.data;
  // Checked before the password, so guessing on is useless while the email is locked.
  if (await isLoginLocked(email)) {
    return { error: "Too many failed attempts. Try again in 15 minutes.", values };
  }

  const user = await findUserByEmail(email);
  // Always run one bcrypt comparison, even for an unknown email, so the response time
  // does not reveal whether an account exists.
  const passwordOk = await verifyPassword(password, user?.passwordHash ?? DUMMY_PASSWORD_HASH);

  // One generic message for "no such email" and "wrong password"
  if (!user || !passwordOk) {
    await recordFailedLogin(email);
    return { error: "Incorrect email or password.", values };
  }

  await clearFailedLogins(email);
  await startSession(user.id);
  redirect("/");
}
