import Link from "next/link";
import { categoryPicture } from "@/components/items/item-photo";
import { formatRs } from "@/lib/money";
import type { CategoryWithPrice } from "@/types/models";

// One tile per category that has something to rent; it opens Browse with that category chosen.
// The picture is taller than its space on purpose, so it stands out above the tile.
// On a small screen the row scrolls sideways.
export function CategoryTiles({ categories }: { categories: CategoryWithPrice[] }) {
  return (
    <ul className="-mx-4 flex snap-x scroll-px-4 gap-3.5 overflow-x-auto px-4 pt-12 pb-2 sm:-mx-6 sm:scroll-px-6 sm:px-6 lg:mx-0 lg:grid lg:auto-cols-fr lg:grid-flow-col lg:overflow-visible lg:px-0">
      {categories.map((category) => {
        const picture = categoryPicture(category.name);
        return (
          <li key={category.id} className="w-36 shrink-0 snap-start lg:w-auto">
            <Link
              href={`/items?category=${category.id}`}
              className={`group flex h-full flex-col rounded-2xl px-2 pb-4 text-center text-tile-ink outline-none focus-visible:ring-[3px] focus-visible:ring-ring ${picture.tile}`}
            >
              <span className="-mt-8 flex h-32 items-end justify-center">
                {picture.src && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={picture.src} alt="" className="max-h-full max-w-[92%] object-contain drop-shadow-lg transition-transform duration-200 ease-out motion-safe:group-hover:-translate-y-1.5" />
                )}
              </span>
              <span className="mt-3 text-sm leading-tight font-bold tracking-tight">{category.name}</span>
              <span className="mt-auto pt-1 text-xs">from {formatRs(category.minPrice)} a day</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
