"use client";

import { useActionState } from "react";
import { reviewBookingAction } from "@/app/bookings/actions";
import { Button } from "@/components/ui/button";
import { inputClassName } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import type { FormState } from "@/types/forms";

const initialState: FormState = {};

// REV-1: shown on a completed booking to the renter and the owner, until they have reviewed.
export function ReviewForm({ bookingId, revieweeName }: { bookingId: string; revieweeName: string }) {
  const [state, formAction, pending] = useActionState(reviewBookingAction, initialState);
  const errors = state.fieldErrors ?? {};

  return (
    <form action={formAction} className="space-y-4 rounded-lg border p-5">
      <input type="hidden" name="bookingId" value={bookingId} />
      <p className="font-medium">How was it renting with {revieweeName}?</p>
      {state.error && <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{state.error}</p>}

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">Rating</legend>
        <div className="flex flex-wrap gap-2">
          {[1, 2, 3, 4, 5].map((n) => (
            <label key={n} className="flex cursor-pointer items-center gap-1.5 rounded-md border px-3 py-1.5 text-sm transition-colors hover:bg-accent has-[:checked]:border-primary has-[:checked]:bg-primary/10">
              <input type="radio" name="rating" value={n} required
                     defaultChecked={state.values?.rating === String(n)} />
              {n}★
            </label>
          ))}
        </div>
        {errors.rating && <p className="text-sm text-destructive">{errors.rating[0]}</p>}
      </fieldset>

      <div className="space-y-1">
        <Label htmlFor="comment">Comment (optional)</Label>
        <textarea id="comment" name="comment" rows={3} maxLength={1000}
                  defaultValue={state.values?.comment ?? ""}
                  className={cn(inputClassName, "h-auto py-2")} />
        {errors.comment && <p className="text-sm text-destructive">{errors.comment[0]}</p>}
      </div>

      <Button type="submit" disabled={pending}>{pending ? "Saving..." : "Post review"}</Button>
    </form>
  );
}
