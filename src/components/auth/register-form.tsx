"use client";

import { registerAction } from "@/app/(auth)/register/actions";
import { AuthCard } from "@/components/auth/auth-card";
import { AuthField } from "@/components/auth/auth-field";
import { useFormAction } from "@/components/ui/use-form-action";

export function RegisterForm() {
  const { formAction, errors, values } = useFormAction(registerAction);

  return (
    <AuthCard title="Create your account" description="List items you are not using, or rent what you need."
              action={formAction} submitLabel="Create account"
              other={{ question: "Already have an account?", href: "/login", label: "Log in" }}>
      <AuthField id="fullName" label="Full name" autoComplete="name" defaultValue={values?.fullName} error={errors.fullName} required />
      <AuthField id="email" label="Email" type="email" autoComplete="email" defaultValue={values?.email} error={errors.email} required />
      <AuthField id="phone" label="Phone (optional)" type="tel" autoComplete="tel" defaultValue={values?.phone} error={errors.phone} />
      <AuthField id="password" label="Password" type="password" autoComplete="new-password" error={errors.password} required />
      <AuthField id="confirmPassword" label="Confirm password" type="password" autoComplete="new-password" error={errors.confirmPassword} required />
    </AuthCard>
  );
}
