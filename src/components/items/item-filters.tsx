import { DateRangeField } from "@/components/items/date-range-field";
import { Button } from "@/components/ui/button";
import { Input, inputClassName } from "@/components/ui/input";
import { Field } from "@/components/ui/field";
import type { Category } from "@/types/models";
import type { SearchInput } from "@/lib/validation/item";

type Props = { categories: Category[]; cities: string[]; values: SearchInput };

// A plain GET form: the filters end up in the URL, so a search can be shared,
// bookmarked and reloaded. Only the date picker needs JavaScript.
// The common filters sit in one row; the price is tucked under "Price per day", which opens
// by itself when it is in use.
export function ItemFilters({ categories, cities, values }: Props) {
  const priceInUse = values.minPrice !== undefined || values.maxPrice !== undefined;
  // An old link may name a city that no longer has items; keep it selectable.
  const known = cities.find((c) => c.toLowerCase() === values.city?.toLowerCase());
  const cityOptions = values.city && !known ? [values.city, ...cities] : cities;
  const selectedCity = known ?? values.city ?? "";

  return (
    <form method="GET" action="/items" className="space-y-4 rounded-2xl border bg-card p-4 sm:p-5">
      <div className="grid gap-3 grid-cols-2 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_auto] lg:items-end">
        <Field id="q" label="Search" className="col-span-2 lg:col-span-1">
          <Input id="q" name="q" type="search" placeholder="Drill, tent, camera..." defaultValue={values.q ?? ""} />
        </Field>

        <Field id="category" label="Category">
          <select id="category" name="category" className={inputClassName} defaultValue={values.category ?? ""}>
            <option value="">Any category</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </Field>

        <Field id="city" label="City">
          <select id="city" name="city" className={inputClassName} defaultValue={selectedCity}>
            <option value="">Any city</option>
            {cityOptions.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </Field>

        <div className="col-span-2 space-y-2 lg:col-span-1">
          <p className="text-sm leading-none font-medium">Dates</p>
          <DateRangeField from={values.from} to={values.to} className={`${inputClassName} cursor-pointer truncate text-left`} />
        </div>

        <Button type="submit" className="col-span-2 lg:col-span-1">Search</Button>
      </div>

      <details open={priceInUse}>
        <summary className="w-fit cursor-pointer text-sm font-medium text-muted-foreground transition-colors select-none hover:text-foreground">
          Price per day
        </summary>
        <div className="mt-3 grid max-w-md grid-cols-2 gap-3">
          <Field id="minPrice" label="Lowest (Rs)">
            <Input id="minPrice" name="minPrice" type="number" min="0" placeholder="No minimum" defaultValue={values.minPrice ?? ""} />
          </Field>
          <Field id="maxPrice" label="Highest (Rs)">
            <Input id="maxPrice" name="maxPrice" type="number" min="0" placeholder="No maximum" defaultValue={values.maxPrice ?? ""} />
          </Field>
        </div>
      </details>
    </form>
  );
}
