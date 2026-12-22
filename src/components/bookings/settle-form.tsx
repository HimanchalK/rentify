"use client";

import { useActionState } from "react";
import { settleReturnAction } from "@/app/dashboard/actions";
import { Alert } from "@/components/ui/alert";
import { buttonVariants } from "@/components/ui/button";
import { SubmitButton } from "@/components/ui/submit-button";
import { Input, textareaClassName } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatRs } from "@/lib/money";
import type { FormState } from "@/types/forms";

const initialState: FormState = {};

// RET-1: shown under each rental that is out on rent. <details> opens and closes it without
// any JavaScript, and the form stays in the page either way. The deposit amount is shown to help
// the owner, but never trusted: the database checks the refund against the real amount.
export function SettleForm({ bookingId, depositAmount }: { bookingId: string; depositAmount: string }) {
  const [state, formAction] = useActionState(settleReturnAction, initialState);
  const errors = state.fieldErrors ?? {};
  const id = (name: string) => `${name}-${bookingId}`; // several forms share one page

  return (
    <details className="group border-t">
      <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:ring-inset sm:px-5 [&::-webkit-details-marker]:hidden">
        <span className="text-muted-foreground">Got the item back? Check it and settle the deposit.</span>
        <span className="group-open:hidden"><span className={buttonVariants({ size: "sm" })}>Item returned</span></span>
        <span className="hidden group-open:block"><span className={buttonVariants({ variant: "outline", size: "sm" })}>Close</span></span>
      </summary>
      <form action={formAction} className="space-y-4 border-t bg-muted/40 group-open:animate-rise p-4 sm:p-5">
        <input type="hidden" name="bookingId" value={bookingId} />
        {state.error && <Alert tone="error">{state.error}</Alert>}

        <div className="space-y-2">
          <Label htmlFor={id("returnNote")}>Condition on return</Label>
          <textarea id={id("returnNote")} name="returnNote" rows={3} required maxLength={500}
                    defaultValue={state.values?.returnNote ?? ""}
                    className={textareaClassName} />
          {errors.returnNote && <p className="text-sm text-destructive">{errors.returnNote[0]}</p>}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor={id("refundAmount")}>
              Refund (deposit {formatRs(depositAmount)})
            </Label>
            <Input id={id("refundAmount")} name="refundAmount" type="number" required
                   min={0} max={depositAmount} step="0.01"
                   defaultValue={state.values?.refundAmount ?? depositAmount} />
            {errors.refundAmount && <p className="text-sm text-destructive">{errors.refundAmount[0]}</p>}
          </div>

          <div className="space-y-2">
            <Label htmlFor={id("reason")}>Reason (needed if you keep any of it)</Label>
            <Input id={id("reason")} name="reason" maxLength={500} defaultValue={state.values?.reason ?? ""} />
            {errors.reason && <p className="text-sm text-destructive">{errors.reason[0]}</p>}
          </div>
        </div>

        <div className="flex justify-end">
          <SubmitButton className="w-full sm:w-auto">
            Settle return
          </SubmitButton>
        </div>
        </form>
    </details>
  );
}
