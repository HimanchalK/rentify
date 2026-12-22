"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth/guards";
import { idSchema } from "@/lib/validation/id";
import { rejectionSchema } from "@/lib/validation/verification";
import { approveVerification, rejectVerification } from "@/services/verification-service";

const PAGE = "/admin/verifications";

export async function approveAction(formData: FormData): Promise<void> {
  // Checked here too: never trust that the page was admin-only.
  const admin = await requireRole("admin");

  const id = idSchema.safeParse(formData.get("requestId"));
  if (!id.success) redirect(`${PAGE}?error=invalid`);

  const done = await approveVerification(id.data, admin.id);
  revalidatePath(PAGE);
  if (!done) redirect(`${PAGE}?error=reviewed`);
}

export async function rejectAction(formData: FormData): Promise<void> {
  const admin = await requireRole("admin");

  const id = idSchema.safeParse(formData.get("requestId"));
  if (!id.success) redirect(`${PAGE}?error=invalid`);

  // Errors come back as a query parameter, so the form stays a plain server-rendered
  // form and works even before JavaScript loads.
  const parsed = rejectionSchema.safeParse({ note: formData.get("note") });
  if (!parsed.success) redirect(`${PAGE}?error=reason&request=${id.data}`);

  const done = await rejectVerification(id.data, admin.id, parsed.data.note);
  revalidatePath(PAGE);
  if (!done) redirect(`${PAGE}?error=reviewed`);
}
