"use client";

import Link from "next/link";
import { useActionState } from "react";
import { registerAction } from "@/app/(auth)/register/actions";
import { AuthField } from "@/components/auth/auth-field";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import type { FormState } from "@/types/forms";

const initialState: FormState = {};

export function RegisterForm() {
  const [state, formAction, pending] = useActionState(registerAction, initialState);
  const errors = state.fieldErrors ?? {};

  return (
    <Card className="w-full max-w-sm">
      <CardHeader>
        <CardTitle className="font-heading text-section font-semibold tracking-tight">Create your account</CardTitle>
        <CardDescription>List items you are not using, or rent what you need.</CardDescription>
      </CardHeader>
      <form action={formAction}>
        <CardContent className="space-y-4">
          <AuthField id="fullName" label="Full name" autoComplete="name" defaultValue={state.values?.fullName} error={errors.fullName?.[0]} required />
          <AuthField id="email" label="Email" type="email" autoComplete="email" defaultValue={state.values?.email} error={errors.email?.[0]} required />
          <AuthField id="phone" label="Phone (optional)" type="tel" autoComplete="tel" defaultValue={state.values?.phone} error={errors.phone?.[0]} />
          <AuthField id="password" label="Password" type="password" autoComplete="new-password" error={errors.password?.[0]} required />
          <AuthField id="confirmPassword" label="Confirm password" type="password" autoComplete="new-password" error={errors.confirmPassword?.[0]} required />
        </CardContent>
        <CardFooter className="mt-2 flex flex-col gap-4">
          <Button type="submit" className="w-full" disabled={pending}>
            {pending ? "Creating account..." : "Create account"}
          </Button>
          <p className="text-sm text-muted-foreground">
            Already have an account?{" "}
            <Link href="/login" className="font-medium text-foreground underline underline-offset-4">Log in</Link>
          </p>
        </CardFooter>
      </form>
    </Card>
  );
}
