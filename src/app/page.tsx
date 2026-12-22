import Link from "next/link";
import { Page, Section } from "@/components/layout/page";
import { buttonVariants } from "@/components/ui/button";
import { ItemCard } from "@/components/items/item-card";
import { searchItems } from "@/db/queries/items";
import { getCurrentUser } from "@/lib/auth/session";
import { EmptyState } from "@/components/layout/empty-state";

// The landing page: what Rentify is, and the newest active listings.
export default async function Home() {
  const [{ items }, user] = await Promise.all([searchItems({}), getCurrentUser()]);
  const newest = items.slice(0, 4);

  return (
    <Page className="gap-12 sm:gap-16">
      <section className="space-y-5 pt-6 sm:pt-12">
        <h1 className="max-w-3xl font-heading text-hero font-semibold tracking-tight text-balance">Rent what you need. Lend what you don&apos;t.</h1>
        <p className="max-w-2xl text-pretty text-muted-foreground sm:text-lg">
          Rentify connects people with idle items to people who need them for a few days. Owners
          approve each request, a security deposit is held, and both sides review each other afterwards.
        </p>
        <div className="flex flex-wrap gap-3">
          <Link href="/items" className={buttonVariants({ size: "lg" })}>
            Browse items
          </Link>
          {user?.role !== "admin" && (
            <Link href="/items/new" className={buttonVariants({ variant: "outline", size: "lg" })}>
              List an item
            </Link>
          )}
        </div>
      </section>

      <Section title="Newly listed">
        {newest.length === 0 ? (
          <EmptyState title="No items yet">Be the first to list one.</EmptyState>
        ) : (
          <div className="stagger grid gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
            {newest.map((item) => <ItemCard key={item.id} item={item} />)}
          </div>
        )}
      </Section>
    </Page>
  );
}
