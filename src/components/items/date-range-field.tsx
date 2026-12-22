"use client";

import { useState } from "react";
import { Popover } from "@base-ui/react/popover";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { daysFromToday, formatDateRange, todayISO } from "@/lib/dates";

const QUICK = [
  { label: "Today", days: 1 },
  { label: "Next 3 days", days: 3 },
  { label: "Next 7 days", days: 7 },
];

// "Add dates" in a search form. The chosen days sit in two hidden inputs named `from` and `to`,
// so they are sent with the rest of the form. The small window only helps to fill them in.
export function DateRangeField({ from = "", to = "", className }: { from?: string; to?: string; className?: string }) {
  const [range, setRange] = useState({ from, to });

  // Both days are always set together: choosing the first one means "that day" until a later
  // last day is chosen, so the end can never be before the start.
  const pickFrom = (day: string) => setRange((r) => ({ from: day, to: r.to > day ? r.to : day }));
  const pickTo = (day: string) => setRange((r) => ({ from: r.from && r.from < day ? r.from : day, to: day }));
  const clear = () => setRange({ from: "", to: "" });

  return (
    <Popover.Root>
      {range.from && <input type="hidden" name="from" value={range.from} />}
      {range.to && <input type="hidden" name="to" value={range.to} />}
      <Popover.Trigger type="button" aria-label={range.from ? `Dates: ${formatDateRange(range.from, range.to)}` : "Add dates"} className={className}>
        {range.from ? formatDateRange(range.from, range.to) : <span className="text-muted-foreground">Add dates</span>}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner sideOffset={20} collisionPadding={16} className="z-50">
          <Popover.Popup className="w-[22rem] max-w-[calc(100vw-2rem)] origin-(--transform-origin) space-y-4 rounded-2xl border bg-popover p-4 text-popover-foreground shadow-xl shadow-black/10 transition-[scale,opacity] duration-200 ease-out outline-none data-ending-style:opacity-0 data-ending-style:duration-100 data-starting-style:opacity-0 motion-safe:data-starting-style:scale-95">
            <Popover.Title className="font-semibold">When do you need it?</Popover.Title>
            <div className="flex flex-wrap gap-2">
              {QUICK.map(({ label, days }) => (
                <Button key={label} type="button" variant="secondary" size="sm" className="rounded-full"
                        onClick={() => setRange({ from: todayISO(), to: daysFromToday(days - 1) })}>
                  {label}
                </Button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="min-w-0 space-y-2">
                <Label htmlFor="pick-from">First day</Label>
                <Input id="pick-from" type="date" min={todayISO()} value={range.from}
                       onChange={(e) => (e.target.value ? pickFrom(e.target.value) : clear())} />
              </div>
              <div className="min-w-0 space-y-2">
                <Label htmlFor="pick-to">Last day</Label>
                <Input id="pick-to" type="date" min={range.from || todayISO()} value={range.to}
                       onChange={(e) => (e.target.value ? pickTo(e.target.value) : clear())} />
              </div>
            </div>
            <Popover.Description className="text-sm text-muted-foreground">
              You will only see items that are free on all of these days.
            </Popover.Description>
            <div className="flex justify-between gap-2">
              <Button type="button" variant="ghost" onClick={clear} disabled={!range.from}>Clear</Button>
              <Popover.Close render={<Button type="button" />}>Done</Popover.Close>
            </div>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
