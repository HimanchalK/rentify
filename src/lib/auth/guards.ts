import "server-only";
import { notFound, redirect } from "next/navigation";
import type { User, UserRole } from "@/types/models";
import { getCurrentUser } from "./session";

// Call at the start of every Server Action and protected page.
// redirect() and notFound() never return, so TypeScript knows the user exists afterwards.
export async function requireUser(): Promise<User> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

// Wrong role gets a 404, so normal users cannot even tell that admin pages exist.
export async function requireRole(role: UserRole): Promise<User> {
  const user = await requireUser();
  if (user.role !== role) notFound();
  return user;
}
// For actions that need a verified account (listing and booking items).
export async function requireVerified(): Promise<User> {
  const user = await requireUser();
  if (user.role === "admin") redirect("/admin"); // admins manage the site, they do not trade on it
  if (!user.isVerified) redirect("/profile/verify?required=1");
  return user;
}