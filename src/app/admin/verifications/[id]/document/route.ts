import { findRequestById } from "@/db/queries/verifications";
import { getCurrentUser } from "@/lib/auth/session";
import { readVerificationDocument } from "@/lib/uploads";
import { idSchema } from "@/lib/validation/verification";

// Serves a stored ID document, to admins only. Everyone else gets the same 404 as a missing file.
const notFound = () => new Response("Not found", { status: 404 });

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") return notFound();

  const { id } = await params;
  if (!idSchema.safeParse(id).success) return notFound();

  const verification = await findRequestById(id);
  if (!verification) return notFound();

  const file = await readVerificationDocument(verification.documentPath);
  if (!file) return notFound();

  return new Response(new Uint8Array(file.bytes), {
    headers: {
      "Content-Type": file.contentType,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
