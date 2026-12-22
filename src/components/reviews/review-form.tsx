"use client";

import { useActionState } from "react";
import { reviewBookingAction } from "@/app/bookings/actions";
import { Alert } from "@/components/ui/alert";
import { SubmitButton } from "@/components/ui/submit-button";
import { textareaClassName } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { FormState } from "@/types/forms";

const initialState: FormState = {};

// REV-1: shown on a completed booking to the renter and the owner, until they have reviewed.
export function ReviewForm({ bookingId, revieweeName }: { bookingId: string; revieweeName: string }) {
  const [state, formAction] = useActionState(reviewBookingAction, initialState);
  const errors = state.fieldErrors ?? {};

  return (
    <form action={formAction} className="space-y-5 rounded-lg border bg-card p-5">
      <input type="hidden" name="bookingId" value={bookingId} />
      <p className="font-medium">How was it renting with {revieweeName}?</p>
      {state.error && <Alert tone="error">{state.error}</Alert>}

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">Rating</legend>
        {/* Real radio buttons, hidden behind stars. A star is filled when it, or any star
            after it, is checked (or pointed at): that is what the :has(~ ...) classes say. */}
        <div className="-mx-1 flex w-fit">
          {[1, 2, 3, 4, 5].map((n) => (
            <label key={n} className="relative cursor-pointer rounded-md px-1 text-3xl leading-none text-muted-foreground/40 transition-[color,scale] duration-150 ease-out hover:text-star motion-safe:hover:scale-110 motion-safe:active:scale-90 has-[:checked]:text-star has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/50 [&:has(~label:hover)]:text-star [&:has(~label_:checked)]:text-star">
              <input type="radio" name="rating" value={n} required className="peer sr-only"
                     defaultChecked={state.values?.rating === String(n)} />
              <span aria-hidden className="inline-block peer-checked:animate-pop">★</span>
              <span className="sr-only">{n} star{n === 1 ? "" : "s"}</span>
            </label>
          ))}
        </div>
        {errors.rating && <p className="text-sm text-destructive">{errors.rating[0]}</p>}
      </fieldset>

      <div className="space-y-2">
        <Label htmlFor="comment">Comment (optional)</Label>
        <textarea id="comment" name="comment" rows={4} maxLength={1000}
                  defaultValue={state.values?.comment ?? ""}
                  placeholder="What went well? What should others know?"
                  className={textareaClassName} />
        {errors.comment && <p className="text-sm text-destructive">{errors.comment[0]}</p>}
      </div>

      <div className="flex justify-end">
        <SubmitButton className="w-full sm:w-auto">Post review</SubmitButton>
      </div>
    </form>
  );
}
