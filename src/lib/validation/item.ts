import { z } from "zod";
import { formatRs } from "@/lib/money";
import { idSchema, idWithMessage } from "@/lib/validation/id";

export const CONDITIONS = ["new", "like_new", "good", "fair"] as const;

export const CONDITION_LABELS: Record<(typeof CONDITIONS)[number], string> = {
  new: "New",
  like_new: "Like new",
  good: "Good",
  fair: "Fair",
};

// The longest booking is 90 days, so the highest total is Rs 90,000,000. That fits
// bookings.total_price, which is numeric(10,2) and stops at 99,999,999.99.
export const MAX_PRICE_PER_DAY = 1_000_000;
const MAX_DEPOSIT = 9_999_999;

// Form fields arrive as strings, so numbers are coerced before being checked. The columns keep
// 2 decimals, so more than that is refused instead of being rounded (0.001 would become 0.00).
const money = (label: string, max: number) =>
  z.coerce
    .number({ error: `Enter a valid ${label}` })
    .max(max, `The ${label} can be at most ${formatRs(max)}`)
    .multipleOf(0.01, "Use at most 2 decimals");

export const itemSchema = z.object({
  title: z.string().trim().min(3, "Give the item a title").max(120, "Title is too long"),
  description: z.string().trim().max(2000, "Description is too long").default(""),
  categoryId: idWithMessage("Choose a category"),
  pricePerDay: money("price", MAX_PRICE_PER_DAY).min(1, "Price per day must be at least Rs 1"),
  securityDeposit: money("deposit", MAX_DEPOSIT).min(0, "Deposit cannot be negative"),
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

// A real calendar date. PostgreSQL has no year 0, so "0000-01-01" is dropped as well.
const optionalDate = z.iso
  .date()
  .refine((d) => d >= "0001-01-01")
  .optional()
  .catch(undefined);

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
