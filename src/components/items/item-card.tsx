import Link from "next/link";
import { formatRs } from "@/lib/money";
import type { ItemSummary } from "@/types/models";

// No box around the card: the photo is the card, and the text sits under it.
export function ItemCard({ item }: { item: ItemSummary }) {
  return (
    <Link
      href={`/items/${item.id}`}
      className="group block min-w-0 rounded-lg outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
    >
      <div className="aspect-[4/3] overflow-hidden rounded-lg bg-muted">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={item.image ?? "/placeholder.svg"}
          alt={item.title}
          className="size-full object-cover transition-transform duration-200 ease-out motion-safe:[@media(hover:hover)]:group-hover:scale-[1.03]"
        />
      </div>
      <div className="space-y-0.5 pt-3">
        <p className="truncate text-[13px] text-muted-foreground" title={`${item.categoryName} · ${item.city}`}>
          {item.categoryName} · {item.city}
        </p>
        <h3 className="line-clamp-2 font-medium" title={item.title}>{item.title}</h3>
        <p className="text-sm">
          <span className="font-semibold">{formatRs(item.pricePerDay)}</span>
          <span className="text-muted-foreground"> / day</span>
        </p>
        <p className="text-[13px] text-muted-foreground">
          {item.averageRating
            ? `★ ${Number(item.averageRating).toFixed(1)} from ${item.reviewCount.toLocaleString("en-US")} review${item.reviewCount === 1 ? "" : "s"}`
            : "No reviews yet"}
        </p>
      </div>
    </Link>
  );
}
