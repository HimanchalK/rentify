import { DateRangeField } from "@/components/items/date-range-field";
import { Button } from "@/components/ui/button";

const cell = "block w-full min-w-0 cursor-pointer appearance-none truncate bg-transparent text-left text-base font-normal outline-none md:text-sm";
const label = "block min-w-0 rounded-lg px-4 py-2 text-left text-xs font-semibold focus-within:ring-[3px] focus-within:ring-ring/50";

// The search on the home page: what, where and when. A plain GET form that opens Browse, with
// the same field names as the filters there, so Browse needs nothing new to understand it.
export function SearchBar({ cities }: { cities: string[] }) {
  return (
    <form method="GET" action="/items" className="grid w-full max-w-3xl grid-cols-2 items-center gap-1 rounded-2xl border-[1.5px] border-foreground bg-card p-2 md:grid-cols-[1.5fr_1fr_1fr_auto]">
      <label className={`${label} col-span-2 md:col-span-1`}>
        What
        <input name="q" type="search" placeholder="Drill, tent, camera" className={`${cell} cursor-text placeholder:text-muted-foreground`} />
      </label>
      <label className={`${label} rounded-none md:border-l`}>
        Where
        <select name="city" defaultValue="" className={cell}>
          <option value="">Any city</option>
          {cities.map((city) => <option key={city} value={city}>{city}</option>)}
        </select>
      </label>
      <div className={`${label} rounded-none border-l`}>
        When
        <DateRangeField className={cell} />
      </div>
      <Button type="submit" size="lg" className="col-span-2 px-7 md:col-span-1 md:h-12">Search</Button>
    </form>
  );
}
