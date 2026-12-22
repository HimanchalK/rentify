import Link from "next/link";
import { CategoryTiles } from "@/components/items/category-tiles";
import { ItemCard } from "@/components/items/item-card";
import { SearchBar } from "@/components/items/search-bar";
import { EmptyState } from "@/components/layout/empty-state";
import { Page, Section } from "@/components/layout/page";
import { buttonVariants } from "@/components/ui/button";
import { listCategoriesWithItems, listCities, searchItems } from "@/db/queries/items";
import { getCurrentUser } from "@/lib/auth/session";

// The landing page: search first, then the categories, then the newest active listings.
export default async function Home() {
  const [{ items }, categories, cities, user] = await Promise.all([
    searchItems({}),
    listCategoriesWithItems(),
    listCities(),
    getCurrentUser(),
  ]);
  const newest = items.slice(0, 8);

  return (
    <Page className="gap-10 sm:gap-12">
      <section className="flex flex-col items-center gap-5 pt-4 text-center sm:pt-10">
        <h1 className="max-w-4xl font-heading text-hero font-extrabold tracking-[-0.05em] text-balance">
          {/* One sentence per line, on every screen. */}
          <span className="block">Rent what you need.</span> <span className="block">Lend what you don&apos;t.</span>
        </h1>
        <p className="text-pretty text-muted-foreground sm:text-lg">From people near you, for as long as you need it.</p>
        <SearchBar cities={cities} />
      </section>

      {categories.length > 0 && <CategoryTiles categories={categories} />}

      <Section title="Newly listed">
        {newest.length === 0 ? (
          <EmptyState title="No items yet">Be the first to list one.</EmptyState>
        ) : (
          <div className="stagger grid grid-cols-2 gap-x-3 gap-y-6 sm:gap-x-5 sm:gap-y-8 lg:grid-cols-4">
            {newest.map((item) => <ItemCard key={item.id} item={item} />)}
          </div>
        )}
      </Section>

      {user?.role !== "admin" && (
        <section className="flex flex-wrap items-center justify-between gap-x-8 gap-y-5 rounded-2xl bg-brand/8 p-6 sm:p-8">
          <div className="space-y-1">
            <h2 className="font-heading text-section font-bold tracking-tight">Got something you rarely use?</h2>
            <p className="text-muted-foreground">Set your price and deposit. You approve every request yourself.</p>
          </div>
          <Link href="/items/new" className={buttonVariants({ size: "lg", className: "w-full sm:w-auto" })}>List an item</Link>
        </section>
      )}
    </Page>
  );
}
