import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import type { ItemSummary } from "@/types/models";

export function ItemCard({ item }: { item: ItemSummary }) {
  return (
    <Link href={`/items/${item.id}`} className="block">
      <Card className="h-full overflow-hidden transition-shadow hover:shadow-md">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={item.image ?? "/placeholder.svg"}
          alt={item.title}
          className="h-40 w-full object-cover"
        />
        <CardContent className="space-y-1 p-4">
          <p className="text-xs text-muted-foreground">{item.categoryName} · {item.city}</p>
          <h3 className="font-medium leading-tight">{item.title}</h3>
          <p className="text-sm">
            <span className="font-semibold">Rs {Number(item.pricePerDay).toLocaleString()}</span>
            <span className="text-muted-foreground"> / day</span>
          </p>
          <p className="text-xs text-muted-foreground">
            {item.averageRating
              ? `${Number(item.averageRating).toFixed(1)} from ${item.reviewCount} review${item.reviewCount === 1 ? "" : "s"}`
              : "No reviews yet"}
          </p>
        </CardContent>
      </Card>
    </Link>
  );
}
