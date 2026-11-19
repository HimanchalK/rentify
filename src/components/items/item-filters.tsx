import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Category } from "@/types/models";
import type { SearchInput } from "@/lib/validation/item";

const field = "h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm";

// A plain GET form: the filters end up in the URL, so a search can be shared,
// bookmarked and reloaded. No JavaScript needed.
export function ItemFilters({ categories, values }: { categories: Category[]; values: SearchInput }) {
  return (
    <form method="GET" action="/items" className="grid gap-3 rounded-lg border p-4 sm:grid-cols-2 lg:grid-cols-4">
      <div className="space-y-1 sm:col-span-2">
        <Label htmlFor="q">Search</Label>
        <Input id="q" name="q" placeholder="Drill, tent, camera..." defaultValue={values.q ?? ""} />
      </div>

      <div className="space-y-1">
        <Label htmlFor="category">Category</Label>
        <select id="category" name="category" className={field} defaultValue={values.category ?? ""}>
          <option value="">Any category</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </div>

      <div className="space-y-1">
        <Label htmlFor="city">City</Label>
        <Input id="city" name="city" placeholder="Any city" defaultValue={values.city ?? ""} />
      </div>

      <div className="space-y-1">
        <Label htmlFor="minPrice">Min price</Label>
        <Input id="minPrice" name="minPrice" type="number" min="0" defaultValue={values.minPrice ?? ""} />
      </div>

      <div className="space-y-1">
        <Label htmlFor="maxPrice">Max price</Label>
        <Input id="maxPrice" name="maxPrice" type="number" min="0" defaultValue={values.maxPrice ?? ""} />
      </div>

      <div className="space-y-1">
        <Label htmlFor="from">Free from</Label>
        <Input id="from" name="from" type="date" defaultValue={values.from ?? ""} />
      </div>

      <div className="space-y-1">
        <Label htmlFor="to">Free until</Label>
        <Input id="to" name="to" type="date" defaultValue={values.to ?? ""} />
      </div>

      <div className="flex items-end gap-2 sm:col-span-2 lg:col-span-4">
        <Button type="submit">Apply filters</Button>
        <Link href="/items" className="inline-flex h-9 items-center rounded-md border px-4 text-sm hover:bg-accent">
          Clear
        </Link>
      </div>
    </form>
  );
}
