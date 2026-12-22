import Link from "next/link";
import { ItemPhoto } from "@/components/items/item-photo";
import { Page, PageHeader } from "@/components/layout/page";
import { Badge } from "@/components/ui/badge";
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
    <Page>
      <PageHeader title="My listings" action={<Link href="/items/new" className={buttonVariants()}>List an item</Link>} />

      {items.length === 0 ? (
        <EmptyState title="No listings yet" action={{ href: "/items/new", label: "List an item" }}>
          You have not listed anything yet.
        </EmptyState>
      ) : (
        <div className="stagger space-y-3">
          {items.map((item) => (
            <Card key={item.id} className="py-0 transition-shadow duration-200 ease-out hover:shadow-md hover:shadow-black/5">
              <CardContent className="flex items-center gap-4 p-4 sm:p-5">
                <div className="size-16 shrink-0 overflow-hidden rounded-xl sm:size-20">
                  <ItemPhoto src={item.image} categoryName={item.categoryName} alt="" small />
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link href={`/items/${item.id}`} className="min-w-0 font-medium break-words hover:underline">{item.title}</Link>
                    <Badge tone={item.isActive ? "emerald" : "neutral"}>{item.isActive ? "Active" : "Deactivated"}</Badge>
                    {item.pendingCount > 0 && <Badge tone="amber" dot>{item.pendingCount} waiting for you</Badge>}
                  </div>
                  <p className="text-sm break-words text-muted-foreground">
                    {item.categoryName} · {item.city} · {formatRs(item.pricePerDay)}/day
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {item.bookingCount} booking{item.bookingCount === 1 ? "" : "s"}
                  </p>
                </div>
                <Link href={`/items/${item.id}/edit`} className={buttonVariants({ variant: "outline" })}>Edit</Link>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </Page>
  );
}
