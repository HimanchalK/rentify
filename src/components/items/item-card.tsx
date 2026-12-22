import Link from "next/link";
import { formatRs } from "@/lib/money";
import type { ItemSummary } from "@/types/models";

// No box around the card: the photo is the card, and the text sits under it.
export function ItemCard({ item }: { item: ItemSummary }) {
  return (
    <Link
      href={`/items/${item.id}`}
      className="group block min-w-0 rounded-xl outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
    >
      <div className="aspect-[4/3] overflow-hidden rounded-xl bg-muted transition-shadow duration-200 ease-out group-hover:shadow-lg group-hover:shadow-black/10">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={item.image ?? "/placeholder.svg"}
          alt={item.title}
          className="size-full object-cover transition-transform duration-300 ease-out motion-safe:[@media(hover:hover)]:group-hover:scale-[1.03]"
        />
      </div>
      <div className="space-y-0.5 pt-3">
        <h3 className="line-clamp-2 font-medium break-words" title={item.title}>{item.title}</h3>
        <p className="truncate text-sm text-muted-foreground" title={`${item.categoryName} · ${item.city}`}>
          {item.categoryName} · {item.city}
        </p>
        <p className="text-sm text-muted-foreground">
          {item.averageRating ? (
            <>
              <span aria-hidden className="text-star">★</span> <span className="sr-only">Rated</span>
              <span className="text-foreground">{Number(item.averageRating).toFixed(1)}</span>
              {` (${item.reviewCount.toLocaleString("en-US")})`}
            </>
          ) : (
            "No reviews yet"
          )}
        </p>
        <p className="pt-1 text-sm">
          <span className="font-semibold">{formatRs(item.pricePerDay)}</span>
          <span className="text-muted-foreground"> / day</span>
        </p>
      </div>
    </Link>
  );
}
