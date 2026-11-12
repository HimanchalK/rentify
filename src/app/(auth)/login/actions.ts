"use server";

import { redirect } from "next/navigation";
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

  const user = await findUserByEmail(parsed.data.email);
  // Always run one bcrypt comparison, even for an unknown email, so the response time
  // does not reveal whether an account exists.
  const passwordOk = await verifyPassword(parsed.data.password, user?.passwordHash ?? DUMMY_PASSWORD_HASH);

  // One generic message for "no such email" and "wrong password"
  if (!user || !passwordOk) {
    return { error: "Incorrect email or password.", values };
  }

  await startSession(user.id);
  redirect("/");
}
