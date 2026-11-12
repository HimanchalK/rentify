"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { isUniqueViolation } from "@/db/errors";
import { createUser } from "@/db/queries/users";
import { hashPassword } from "@/lib/auth/password";
import { startSession } from "@/lib/auth/session";
import { registerSchema } from "@/lib/validation/auth";
import type { FormState } from "@/types/forms";

export async function registerAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const raw = Object.fromEntries(formData) as Record<string, string>;
  const values = { fullName: raw.fullName ?? "", email: raw.email ?? "", phone: raw.phone ?? "" };

  const parsed = registerSchema.safeParse(raw);
  if (!parsed.success) {
    return { fieldErrors: z.flattenError(parsed.error).fieldErrors, values };
  }

  const { fullName, email, phone, password } = parsed.data;
  try {
    const user = await createUser({
      fullName,
      email,
      passwordHash: await hashPassword(password),
      phone: phone || null,
    });
    await startSession(user.id);
  } catch (err) {
    if (isUniqueViolation(err)) {
      return { fieldErrors: { email: ["An account with this email already exists"] }, values };
    }
    throw err;
  }

  redirect("/"); // outside try/catch: redirect() works by throwing
}
