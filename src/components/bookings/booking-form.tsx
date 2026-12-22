"use client";

import { useActionState, useState } from "react";
import { requestBookingAction } from "@/app/bookings/actions";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { countDays, todayISO } from "@/lib/dates";
import { formatRs } from "@/lib/money";
import type { FormState } from "@/types/forms";

const initialState: FormState = {};

export function BookingForm({ itemId, pricePerDay }: { itemId: string; pricePerDay: string }) {
  const [state, formAction, pending] = useActionState(requestBookingAction, initialState);
  const [start, setStart] = useState(state.values?.startDate ?? "");
  const [end, setEnd] = useState(state.values?.endDate ?? "");
  const errors = state.fieldErrors ?? {};

  // Shown while typing; the server works the real total out again before saving.
  const days = start && end && end >= start ? countDays(start, end) : 0;
  const total = days * Number(pricePerDay);

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="itemId" value={itemId} />
      <p className="font-medium">Request these dates</p>
      {state.error && <Alert tone="error">{state.error}</Alert>}

      <div className="grid gap-3 sm:grid-cols-2 lg:gap-2">
        <div className="min-w-0 space-y-2">
          <Label htmlFor="startDate">From</Label>
          <Input id="startDate" name="startDate" type="date" required min={todayISO()}
                 value={start} onChange={(e) => setStart(e.target.value)} />
          {errors.startDate && <p className="text-sm text-destructive">{errors.startDate[0]}</p>}
        </div>
        <div className="min-w-0 space-y-2">
          <Label htmlFor="endDate">Until</Label>
          <Input id="endDate" name="endDate" type="date" required min={start || todayISO()}
                 value={end} onChange={(e) => setEnd(e.target.value)} />
          {errors.endDate && <p className="text-sm text-destructive">{errors.endDate[0]}</p>}
        </div>
      </div>

      {days > 0 && (
        <p className="flex justify-between text-sm">
          <span className="text-muted-foreground">{formatRs(pricePerDay)} × {days} day{days === 1 ? "" : "s"}</span>
          <span className="font-semibold tabular-nums">{formatRs(total)}</span>
        </p>
      )}

      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? "Sending request..." : "Request booking"}
      </Button>
      <p className="text-xs text-muted-foreground">
        The owner approves or rejects your request. The deposit is held once approved.
      </p>
    </form>
  );
}
