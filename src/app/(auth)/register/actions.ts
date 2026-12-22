"use server";

import { redirect } from "next/navigation";
import { isUniqueViolation } from "@/db/errors";
import { createUser } from "@/db/queries/users";
import { hashPassword } from "@/lib/auth/password";
import { startSession } from "@/lib/auth/session";
import { registerSchema } from "@/lib/validation/auth";
import { parseForm } from "@/lib/validation/form";
import type { FormState } from "@/types/forms";

export async function registerAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const form = parseForm(registerSchema, formData, ["fullName", "email", "phone"]);
  if (form.failed) return form.failed;

  const { fullName, email, phone, password } = form.data;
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
      return { fieldErrors: { email: ["An account with this email already exists"] }, values: form.values };
    }
    throw err;
  }

  redirect("/"); // outside try/catch: redirect() works by throwing
}
