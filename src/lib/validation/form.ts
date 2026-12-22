import { z } from "zod";
import type { FormState } from "@/types/forms";

type Result<T> =
  | { failed: FormState }
  | { failed?: undefined; data: T; values: Record<string, string> };

// Checks a submitted form against a Zod schema. If something is wrong, `failed` is what the
// action returns to its form. `keep` names the fields to put back in the inputs (never passwords).
export function parseForm<T>(schema: z.ZodType<T>, formData: FormData, keep: string[]): Result<T> {
  // Files are left out here; the actions read those themselves.
  const text = Object.fromEntries([...formData].filter(([, value]) => typeof value === "string")) as Record<string, string>;
  const values = Object.fromEntries(keep.map((name) => [name, text[name] ?? ""]));

  const parsed = schema.safeParse(text);
  if (!parsed.success) return { failed: { fieldErrors: z.flattenError(parsed.error).fieldErrors, values } };
  return { data: parsed.data, values };
}
