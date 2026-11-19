"use client";

import { useActionState } from "react";
import { settleReturnAction } from "@/app/dashboard/actions";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Input, inputClassName } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatRs } from "@/lib/money";
import type { FormState } from "@/types/forms";

const initialState: FormState = {};

// RET-1: shown under each rental that is out on rent. The deposit amount is shown to help
// the owner, but never trusted: the database checks the refund against the real amount.
export function SettleForm({ bookingId, depositAmount }: { bookingId: string; depositAmount: string }) {
  const [state, formAction, pending] = useActionState(settleReturnAction, initialState);
  const errors = state.fieldErrors ?? {};
  const id = (name: string) => `${name}-${bookingId}`; // several forms share one page

  return (
    <form action={formAction} className="w-full space-y-3 rounded-lg border bg-muted/40 p-4 sm:w-72">
      <input type="hidden" name="bookingId" value={bookingId} />
      <p className="text-sm font-medium">Item returned? Settle the deposit</p>
      {state.error && <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{state.error}</p>}

      <div className="space-y-1">
        <Label htmlFor={id("returnNote")}>Condition on return</Label>
        <textarea id={id("returnNote")} name="returnNote" rows={2} required maxLength={500}
                  defaultValue={state.values?.returnNote ?? ""}
                  className={cn(inputClassName, "h-auto py-2")} />
        {errors.returnNote && <p className="text-sm text-destructive">{errors.returnNote[0]}</p>}
      </div>

      <div className="space-y-1">
        <Label htmlFor={id("refundAmount")}>
          Refund (deposit {formatRs(depositAmount)})
        </Label>
        <Input id={id("refundAmount")} name="refundAmount" type="number" required
               min={0} max={depositAmount} step="0.01"
               defaultValue={state.values?.refundAmount ?? depositAmount} />
        {errors.refundAmount && <p className="text-sm text-destructive">{errors.refundAmount[0]}</p>}
      </div>

      <div className="space-y-1">
        <Label htmlFor={id("reason")}>Reason (needed if you keep any of it)</Label>
        <Input id={id("reason")} name="reason" maxLength={500} defaultValue={state.values?.reason ?? ""} />
        {errors.reason && <p className="text-sm text-destructive">{errors.reason[0]}</p>}
      </div>

      <Button type="submit" size="sm" className="w-full" disabled={pending}>
        {pending ? "Saving..." : "Settle return"}
      </Button>
    </form>
  );
}
