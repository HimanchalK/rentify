import Link from "next/link";
import { ItemPhoto } from "@/components/items/item-photo";
import { formatRs } from "@/lib/money";
import type { ItemSummary } from "@/types/models";

// No box around the card: the photo is the card, and the text sits under it.
// `dates` are the days searched for. They go along in the link, so the item's page can fill
// in the booking form with them.
export function ItemCard({ item, dates }: { item: ItemSummary; dates?: { from: string; to: string } }) {
  return (
    <Link
      href={{ pathname: `/items/${item.id}`, query: dates }}
      className="group block min-w-0 rounded-2xl outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
    >
      <div className="aspect-[4/3] overflow-hidden rounded-2xl ring-1 ring-foreground/5">
        <ItemPhoto
          src={item.image}
          categoryName={item.categoryName}
          alt={item.title}
          className="transition-transform duration-200 ease-out motion-safe:[@media(hover:hover)]:group-hover:scale-[1.03]"
        />
      </div>
      <div className="pt-3 text-sm">
        <h3 className="line-clamp-2 text-base leading-snug font-semibold break-words" title={item.title}>{item.title}</h3>
        <p className="truncate text-muted-foreground">
          {item.city}
          {item.averageRating && (
            <>
              , <span aria-hidden className="text-star">★</span> <span className="sr-only">rated</span>
              <span className="text-foreground">{Number(item.averageRating).toFixed(1)}</span>
              {` (${item.reviewCount.toLocaleString("en-US")})`}
            </>
          )}
        </p>
        <p className="pt-1"><span className="text-base font-bold">{formatRs(item.pricePerDay)}</span> a day</p>
      </div>
    </Link>
  );
}
