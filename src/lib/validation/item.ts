import { z } from "zod";
import { idSchema, idWithMessage } from "@/lib/validation/id";

export const CONDITIONS = ["new", "like_new", "good", "fair"] as const;

export const CONDITION_LABELS: Record<(typeof CONDITIONS)[number], string> = {
  new: "New",
  like_new: "Like new",
  good: "Good",
  fair: "Fair",
};

// Form fields arrive as strings, so numbers are coerced before being checked.
const money = (label: string) =>
  z.coerce
    .number({ error: `Enter a valid ${label}` })
    .max(9_999_999, `${label} is too large`)
    .refine((n) => Number.isFinite(n), `Enter a valid ${label}`);

export const itemSchema = z.object({
  title: z.string().trim().min(3, "Give the item a title").max(120, "Title is too long"),
  description: z.string().trim().max(2000, "Description is too long").default(""),
  categoryId: idWithMessage("Choose a category"),
  pricePerDay: money("price").refine((n) => n > 0, "Price per day must be more than 0"),
  securityDeposit: money("deposit").refine((n) => n >= 0, "Deposit cannot be negative"),
  condition: z.enum(CONDITIONS, { error: "Choose the item's condition" }),
  city: z.string().trim().min(2, "Enter the city").max(80, "City name is too long"),
});

export type ItemInput = z.infer<typeof itemSchema>;

// Everything in the URL is optional and may be rubbish, so bad values are dropped
// rather than turned into errors: a broken link should still show a usable page.
const optionalText = z
  .string()
  .trim()
  .max(80)
  .optional()
  .catch(undefined)
  .transform((v) => (v ? v : undefined));

// An untouched number box arrives as "", which z.coerce.number() would turn into 0
// (and a max price of 0 matches nothing), so "" counts as "not given".
const optionalNumber = z
  .preprocess((v) => (v === "" ? undefined : v), z.coerce.number().nonnegative().optional())
  .catch(undefined);

const optionalDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .optional()
  .catch(undefined)
  .transform((v) => (v ? v : undefined));

export const searchSchema = z.object({
  q: optionalText,
  category: idSchema.optional().catch(undefined),
  city: optionalText,
  minPrice: optionalNumber,
  maxPrice: optionalNumber,
  from: optionalDate,
  to: optionalDate,
  page: z.coerce.number().int().min(1).max(1000).optional().catch(undefined),
}).transform((f) => {
  // Forgiving ranges: one date means that single day, and a range typed the wrong
  // way round is swapped (PostgreSQL rejects a daterange whose start is after its end).
  let { from, to, minPrice, maxPrice } = f;
  from ??= to;
  to ??= from;
  if (from && to && from > to) [from, to] = [to, from];
  if (minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice) {
    [minPrice, maxPrice] = [maxPrice, minPrice];
  }
  return { ...f, from, to, minPrice, maxPrice };
});

export type SearchInput = z.infer<typeof searchSchema>;
