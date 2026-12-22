"use client";

import { loginAction } from "@/app/(auth)/login/actions";
import { AuthCard } from "@/components/auth/auth-card";
import { AuthField } from "@/components/auth/auth-field";
import { useFormAction } from "@/components/ui/use-form-action";

export function LoginForm() {
  const { formAction, values } = useFormAction(loginAction);

  return (
    <AuthCard title="Log in" description="Welcome back to Rentify." action={formAction} submitLabel="Log in"
              other={{ question: "New to Rentify?", href: "/register", label: "Create an account" }}>
      <AuthField id="email" label="Email" type="email" autoComplete="email" defaultValue={values?.email} required />
      <AuthField id="password" label="Password" type="password" autoComplete="current-password" required />
    </AuthCard>
  );
}
