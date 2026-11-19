import Link from "next/link";
import { ItemCard } from "@/components/items/item-card";
import { searchItems } from "@/db/queries/items";
import { EmptyState } from "@/components/layout/empty-state";

// The landing page: what Rentify is, and the newest active listings.
export default async function Home() {
  const { items } = await searchItems({});
  const newest = items.slice(0, 4);

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-10 px-4 py-12">
      <section className="space-y-4">
        <h1 className="font-heading text-hero font-semibold tracking-tight">Rent what you need. Lend what you don&apos;t.</h1>
        <p className="max-w-2xl text-muted-foreground">
          Rentify connects people with idle items to people who need them for a few days. Owners
          approve each request, a security deposit is held, and both sides review each other afterwards.
        </p>
        <div className="flex flex-wrap gap-3">
          <Link href="/items"
                className="inline-flex h-9 items-center rounded-md bg-primary px-4 text-sm text-primary-foreground hover:bg-primary/90">
            Browse items
          </Link>
          <Link href="/items/new" className="inline-flex h-9 items-center rounded-md border px-4 text-sm hover:bg-accent">
            List an item
          </Link>
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="font-heading text-section font-semibold tracking-tight">Newly listed</h2>
        {newest.length === 0 ? (
          <EmptyState title="No items yet">Be the first to list one.</EmptyState>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {newest.map((item) => <ItemCard key={item.id} item={item} />)}
          </div>
        )}
      </section>
    </main>
  );
}
