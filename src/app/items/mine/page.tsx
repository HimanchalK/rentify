import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { listItemsByOwner } from "@/db/queries/items";
import { requireUser } from "@/lib/auth/guards";
import { formatRs } from "@/lib/money";
import { EmptyState } from "@/components/layout/empty-state";

export const metadata = { title: "My listings | Rentify" };

export default async function MyListingsPage() {
  const user = await requireUser();
  const items = await listItemsByOwner(user.id);

  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-4 px-4 py-8">
      <div className="flex items-center justify-between gap-4">
        <h1 className="font-heading text-title font-semibold tracking-tight">My listings</h1>
        <Link href="/items/new" className="text-sm underline underline-offset-4">List an item</Link>
      </div>

      {items.length === 0 ? (
        <EmptyState title="No listings yet" action={{ href: "/items/new", label: "List an item" }}>
          You have not listed anything yet.
        </EmptyState>
      ) : (
        items.map((item) => (
          <Card key={item.id} className="py-0">
            <CardContent className="flex items-center gap-4 p-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={item.image ?? "/placeholder.svg"} alt="" className="size-16 shrink-0 rounded-md bg-muted object-cover" />
              <div className="min-w-0 flex-1">
                <Link href={`/items/${item.id}`} className="font-medium break-words hover:underline">{item.title}</Link>
                <p className="truncate text-sm text-muted-foreground">
                  {item.categoryName} · {item.city} · {formatRs(item.pricePerDay)}/day
                </p>
                <p className="text-xs text-muted-foreground">
                  {item.isActive ? "Active" : "Deactivated"} · {item.bookingCount} booking
                  {item.bookingCount === 1 ? "" : "s"}
                  {item.pendingCount > 0 && ` · ${item.pendingCount} waiting for you`}
                </p>
              </div>
              <Link href={`/items/${item.id}/edit`} className={buttonVariants({ variant: "outline", size: "sm" })}>Edit</Link>
            </CardContent>
          </Card>
        ))
      )}
    </main>
  );
}
