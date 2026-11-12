"use client";

import Link from "next/link";
import { useActionState } from "react";
import { loginAction } from "@/app/(auth)/login/actions";
import { AuthField } from "@/components/auth/auth-field";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import type { FormState } from "@/types/forms";

const initialState: FormState = {};

export function LoginForm() {
  const [state, formAction, pending] = useActionState(loginAction, initialState);

  return (
    <Card className="w-full max-w-md">
      <CardHeader>
        <CardTitle className="font-heading text-2xl">Log in</CardTitle>
        <CardDescription>Welcome back to Rentify.</CardDescription>
      </CardHeader>
      <form action={formAction}>
        <CardContent className="space-y-4">
          {state.error && (
            <p role="alert" className="text-sm text-destructive">{state.error}</p>
          )}
          <AuthField id="email" label="Email" type="email" autoComplete="email" defaultValue={state.values?.email} required />
          <AuthField id="password" label="Password" type="password" autoComplete="current-password" required />
        </CardContent>
        <CardFooter className="mt-6 flex flex-col gap-3">
          <Button type="submit" className="w-full" disabled={pending}>
            {pending ? "Logging in..." : "Log in"}
          </Button>
          <p className="text-sm text-muted-foreground">
            New to Rentify?{" "}
            <Link href="/register" className="underline underline-offset-4">Create an account</Link>
          </p>
        </CardFooter>
      </form>
    </Card>
  );
}
