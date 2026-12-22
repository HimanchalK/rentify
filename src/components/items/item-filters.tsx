import { Button } from "@/components/ui/button";
import { Input, inputClassName } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Category } from "@/types/models";
import type { SearchInput } from "@/lib/validation/item";

type Props = { categories: Category[]; cities: string[]; values: SearchInput };

// A plain GET form: the filters end up in the URL, so a search can be shared,
// bookmarked and reloaded. No JavaScript needed.
// The common filters sit in one row; price and dates are tucked under "More filters",
// which opens by itself when one of them is in use.
export function ItemFilters({ categories, cities, values }: Props) {
  const moreInUse = values.minPrice !== undefined || values.maxPrice !== undefined || values.from !== undefined;
  // An old link may name a city that no longer has items; keep it selectable.
  const known = cities.find((c) => c.toLowerCase() === values.city?.toLowerCase());
  const cityOptions = values.city && !known ? [values.city, ...cities] : cities;
  const selectedCity = known ?? values.city ?? "";

  return (
    <form method="GET" action="/items" className="space-y-4 rounded-xl border bg-card p-4 shadow-xs sm:p-5">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_auto] lg:items-end">
        <div className="space-y-2 sm:col-span-2 lg:col-span-1">
          <Label htmlFor="q">Search</Label>
          <Input id="q" name="q" type="search" placeholder="Drill, tent, camera..." defaultValue={values.q ?? ""} />
        </div>

        <div className="space-y-2">
          <Label htmlFor="category">Category</Label>
          <select id="category" name="category" className={inputClassName} defaultValue={values.category ?? ""}>
            <option value="">Any category</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>

        <div className="space-y-2">
          <Label htmlFor="city">City</Label>
          <select id="city" name="city" className={inputClassName} defaultValue={selectedCity}>
            <option value="">Any city</option>
            {cityOptions.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>

        <Button type="submit" className="sm:col-span-2 lg:col-span-1">Search</Button>
      </div>

      <details open={moreInUse}>
        <summary className="w-fit cursor-pointer text-sm font-medium text-muted-foreground transition-colors select-none hover:text-foreground">
          More filters: price and dates
        </summary>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-2">
            <Label htmlFor="minPrice">Min price per day (Rs)</Label>
            <Input id="minPrice" name="minPrice" type="number" min="0" placeholder="No minimum" defaultValue={values.minPrice ?? ""} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="maxPrice">Max price per day (Rs)</Label>
            <Input id="maxPrice" name="maxPrice" type="number" min="0" placeholder="No maximum" defaultValue={values.maxPrice ?? ""} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="from">Available from</Label>
            <Input id="from" name="from" type="date" defaultValue={values.from ?? ""} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="to">Available until</Label>
            <Input id="to" name="to" type="date" defaultValue={values.to ?? ""} />
          </div>
          <p className="text-xs text-muted-foreground sm:col-span-2 lg:col-span-4">
            Pick one date to see what is free that day, or both for a range. Then press Search.
          </p>
        </div>
      </details>
    </form>
  );
}
