import Link from "next/link";
import { ItemCard } from "@/components/items/item-card";
import { ItemFilters } from "@/components/items/item-filters";
import { Page, PageHeader } from "@/components/layout/page";
import { buttonVariants } from "@/components/ui/button";
import { listCategories, listCities, searchItems } from "@/db/queries/items";
import { getCurrentUser } from "@/lib/auth/session";
import { formatDate } from "@/lib/dates";
import { formatRs } from "@/lib/money";
import { searchSchema } from "@/lib/validation/item";
import { EmptyState } from "@/components/layout/empty-state";

export const metadata = { title: "Browse items | Rentify" };

type Params = Record<string, string | string[] | undefined>;

export default async function BrowseItemsPage({ searchParams }: { searchParams: Promise<Params> }) {
  const raw = await searchParams;
  // Bad values in the URL are dropped rather than rejected, so a broken link still works.
  const filters = searchSchema.parse(raw);
  const [categories, cities, { items, total, page, pageCount }, user] = await Promise.all([
    listCategories(),
    listCities(),
    searchItems(filters),
    getCurrentUser(),
  ]);

  // A link to this search with some filters left out (and page 1 unless one is given).
  // Used for paging and for removing a single filter.
  const linkWithout = (drop: string[], pageNumber = 1) => {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(filters)) {
      if (value !== undefined && key !== "page" && !drop.includes(key)) params.set(key, String(value));
    }
    if (pageNumber > 1) params.set("page", String(pageNumber));
    const qs = params.toString();
    return qs ? `/items?${qs}` : "/items";
  };
  const pageLink = (n: number) => linkWithout([], n);

  // One chip per filter in use; its link is the same search without that filter.
  const { q, category, city, minPrice, maxPrice, from, to } = filters;
  const chips: { label: string; drop: string[] }[] = [];
  if (q) chips.push({ label: `"${q}"`, drop: ["q"] });
  if (category) chips.push({ label: categories.find((c) => c.id === category)?.name ?? "Category", drop: ["category"] });
  if (city) chips.push({ label: city, drop: ["city"] });
  if (minPrice !== undefined && maxPrice !== undefined) chips.push({ label: `${formatRs(minPrice)} to ${formatRs(maxPrice)} a day`, drop: ["minPrice", "maxPrice"] });
  else if (minPrice !== undefined) chips.push({ label: `From ${formatRs(minPrice)} a day`, drop: ["minPrice"] });
  else if (maxPrice !== undefined) chips.push({ label: `Up to ${formatRs(maxPrice)} a day`, drop: ["maxPrice"] });
  if (from && to) chips.push({ label: from === to ? `Free on ${formatDate(from)}` : `Free ${formatDate(from)} to ${formatDate(to)}`, drop: ["from", "to"] });

  return (
    <Page className="gap-6">
      <PageHeader
        title="Browse items"
        action={user?.role !== "admin" && <Link href="/items/new" className={buttonVariants({ variant: "outline" })}>List an item</Link>}
      />

      {/* A new key after every search, so the fields always show the filters in the address. */}
      <ItemFilters key={linkWithout([])} categories={categories} cities={cities} values={filters} />

      {chips.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          {chips.map((chip) => (
            <Link
              key={chip.drop.join()}
              href={linkWithout(chip.drop)}
              aria-label={`Remove filter ${chip.label}`}
              className="inline-flex max-w-full items-center gap-1.5 rounded-full border bg-muted/50 py-1 pr-2 pl-3 transition-colors hover:bg-accent"
            >
              <span className="truncate">{chip.label}</span>
              <span aria-hidden className="text-muted-foreground">✕</span>
            </Link>
          ))}
          <Link href="/items" className="px-1 text-muted-foreground underline underline-offset-4 hover:text-foreground">Clear all</Link>
        </div>
      )}

      {total === 0 ? (
        <EmptyState title="No items match these filters" action={{ href: "/items", label: "Clear filters" }}>
          Try a wider price range, another city or different dates.
        </EmptyState>
      ) : (
        <p className="text-sm text-muted-foreground">{`${total} item${total === 1 ? "" : "s"} found${pageCount > 1 ? `, page ${page} of ${pageCount}` : ""}`}</p>
      )}

      {items.length > 0 && (
        <div className="stagger grid grid-cols-2 gap-x-3 gap-y-6 sm:gap-x-6 sm:gap-y-8 lg:grid-cols-3">
          {items.map((item) => <ItemCard key={item.id} item={item} dates={from && to ? { from, to } : undefined} />)}
        </div>
      )}

      {pageCount > 1 && (
        <nav aria-label="Pages" className="flex items-center justify-center gap-4 pt-4 text-sm">
          {page > 1 && <Link href={pageLink(page - 1)} className={buttonVariants({ variant: "outline", size: "sm" })}>Previous</Link>}
          <span className="text-muted-foreground">Page {page} of {pageCount}</span>
          {page < pageCount && <Link href={pageLink(page + 1)} className={buttonVariants({ variant: "outline", size: "sm" })}>Next</Link>}
        </nav>
      )}
    </Page>
  );
}
