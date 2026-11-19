import { redirect } from "next/navigation";
import { LoginForm } from "@/components/auth/login-form";
import { getCurrentUser } from "@/lib/auth/session";

export const metadata = { title: "Log in | Rentify" };

export default async function LoginPage() {
  if (await getCurrentUser()) redirect("/");
  return (
    <main className="flex flex-1 items-start justify-center px-4 py-12 sm:items-center">
      <LoginForm />
    </main>
  );
}
