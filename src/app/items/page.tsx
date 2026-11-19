import Link from "next/link";
import { ItemCard } from "@/components/items/item-card";
import { ItemFilters } from "@/components/items/item-filters";
import { listCategories, searchItems } from "@/db/queries/items";
import { searchSchema } from "@/lib/validation/item";
import { EmptyState } from "@/components/layout/empty-state";

export const metadata = { title: "Browse items | Rentify" };

type Params = Record<string, string | string[] | undefined>;

export default async function BrowseItemsPage({ searchParams }: { searchParams: Promise<Params> }) {
  const raw = await searchParams;
  // Bad values in the URL are dropped rather than rejected, so a broken link still works.
  const filters = searchSchema.parse(raw);
  const [categories, { items, total, page, pageCount }] = await Promise.all([
    listCategories(),
    searchItems(filters),
  ]);

  // Keeps the current filters when moving between pages
  const pageLink = (n: number) => {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(filters)) {
      if (value !== undefined && key !== "page") params.set(key, String(value));
    }
    if (n > 1) params.set("page", String(n));
    const qs = params.toString();
    return qs ? `/items?${qs}` : "/items";
  };

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-8">
      <div className="flex items-center justify-between gap-4">
        <h1 className="font-heading text-title font-semibold tracking-tight">Browse items</h1>
        <Link href="/items/new" className="text-sm underline underline-offset-4">List an item</Link>
      </div>

      <ItemFilters categories={categories} values={filters} />

      {total === 0 ? (
        <EmptyState title="No items match these filters" action={{ href: "/items", label: "Clear filters" }}>
          Try a wider price range, another city or different dates.
        </EmptyState>
      ) : (
        <p className="text-sm text-muted-foreground">{`${total} item${total === 1 ? "" : "s"} found`}</p>
      )}

      {items.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => <ItemCard key={item.id} item={item} />)}
        </div>
      )}

      {pageCount > 1 && (
        <nav className="flex items-center justify-center gap-3 text-sm">
          {page > 1 && <Link href={pageLink(page - 1)} className="underline underline-offset-4">Previous</Link>}
          <span className="text-muted-foreground">Page {page} of {pageCount}</span>
          {page < pageCount && <Link href={pageLink(page + 1)} className="underline underline-offset-4">Next</Link>}
        </nav>
      )}
    </main>
  );
}
