import { redirect } from "next/navigation";
import { RegisterForm } from "@/components/auth/register-form";
import { getCurrentUser } from "@/lib/auth/session";

export const metadata = { title: "Create account | Rentify" };

export default async function RegisterPage() {
  if (await getCurrentUser()) redirect("/");
  return (
    <main className="flex flex-1 items-start justify-center px-4 py-12 sm:items-center">
      <RegisterForm />
    </main>
  );
}
