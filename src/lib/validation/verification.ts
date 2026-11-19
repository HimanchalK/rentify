import { z } from "zod";

export const DOCUMENT_TYPES = ["citizenship", "passport", "driving_license", "national_id"] as const;

export const DOCUMENT_TYPE_LABELS: Record<(typeof DOCUMENT_TYPES)[number], string> = {
  citizenship: "Citizenship certificate",
  passport: "Passport",
  driving_license: "Driving license",
  national_id: "National ID card",
};

export const submitVerificationSchema = z.object({
  documentType: z.enum(DOCUMENT_TYPES, { error: "Choose a document type" }),
});

export const rejectionSchema = z.object({
  note: z.string().trim().min(3, "Give a short reason").max(500, "Keep the reason under 500 characters"),
});

// Ids are bigint values arriving as digit strings. Checking them first means a
// tampered value gives a clean error instead of a database error.
export const idSchema = z.string().regex(/^\d{1,18}$/, "Invalid id");
