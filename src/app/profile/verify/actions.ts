"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { isUniqueViolation } from "@/db/errors";
import { createVerificationRequest } from "@/db/queries/verifications";
import { requireUser } from "@/lib/auth/guards";
import { checkImageUpload, deleteVerificationDocument, saveVerificationDocument } from "@/lib/uploads";
import { submitVerificationSchema } from "@/lib/validation/verification";
import type { FormState } from "@/types/forms";

export async function submitVerificationAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  if (user.isVerified) return { error: "Your account is already verified." };

  const parsed = submitVerificationSchema.safeParse({ documentType: formData.get("documentType") });
  if (!parsed.success) return { fieldErrors: z.flattenError(parsed.error).fieldErrors };

  const file = formData.get("document");
  const check = await checkImageUpload(file instanceof File ? file : null);
  if (!check.ok) return { fieldErrors: { document: [check.error] } };

  const filename = await saveVerificationDocument(check.bytes, check.ext);
  try {
    await createVerificationRequest({
      userId: user.id,
      documentType: parsed.data.documentType,
      documentPath: filename,
    });
  } catch (err) {
    await deleteVerificationDocument(filename); // do not leave an orphan file behind
    if (isUniqueViolation(err)) {
      return { error: "You already have a request waiting for review." };
    }
    throw err;
  }

  redirect("/profile/verify");
}
