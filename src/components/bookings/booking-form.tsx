"use client";

import { useActionState, useState } from "react";
import { requestBookingAction } from "@/app/bookings/actions";
import { SubmitButton } from "@/components/ui/submit-button";
import { useErrorToast } from "@/components/ui/use-error-toast";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/ui/field";
import { countDays, todayISO } from "@/lib/dates";
import { formatRs } from "@/lib/money";
import type { FormState } from "@/types/forms";

const initialState: FormState = {};

// `from` and `to` are the days searched for, if any, so nobody has to type them twice.
export function BookingForm({ itemId, pricePerDay, from = "", to = "" }: {
  itemId: string;
  pricePerDay: string;
  from?: string;
  to?: string;
}) {
  const [state, formAction] = useActionState(requestBookingAction, initialState);
  useErrorToast(state);
  const [start, setStart] = useState(state.values?.startDate ?? from);
  const [end, setEnd] = useState(state.values?.endDate ?? to);
  const errors = state.fieldErrors ?? {};

  // Shown while typing; the server works the real total out again before saving.
  const days = start && end && end >= start ? countDays(start, end) : 0;
  const total = days * Number(pricePerDay);

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="itemId" value={itemId} />
      <p className="font-medium">Request these dates</p>

      <div className="grid gap-3 sm:grid-cols-2 lg:gap-2">
        <Field id="startDate" label="From" error={errors.startDate} className="min-w-0">
          <Input id="startDate" name="startDate" type="date" required min={todayISO()}
                 value={start} onChange={(e) => setStart(e.target.value)} />
        </Field>
        <Field id="endDate" label="Until" error={errors.endDate} className="min-w-0">
          <Input id="endDate" name="endDate" type="date" required min={start || todayISO()}
                 value={end} onChange={(e) => setEnd(e.target.value)} />
        </Field>
      </div>

      {days > 0 && (
        <p className="flex animate-rise justify-between text-sm">
          <span className="text-muted-foreground">{formatRs(pricePerDay)} × {days} day{days === 1 ? "" : "s"}</span>
          <span className="font-semibold tabular-nums">{formatRs(total)}</span>
        </p>
      )}

      <SubmitButton className="w-full">
        Request booking
      </SubmitButton>
      <p className="text-xs text-muted-foreground">
        The owner approves or rejects your request. The deposit is held once approved.
      </p>
    </form>
  );
}
