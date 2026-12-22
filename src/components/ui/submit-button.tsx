"use client";

import type { ComponentProps } from "react";
import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// The submit button of a form that calls a Server Action. useFormStatus() tells it when its
// own form is being sent: it then shows a spinner and cannot be pressed a second time.
// The label stays in place, only hidden, so the button never changes size.
export function SubmitButton({ children, ...props }: Omit<ComponentProps<typeof Button>, "type" | "disabled">) {
  const { pending } = useFormStatus();
  return (
    <Button {...props} type="submit" disabled={pending} aria-busy={pending}>
      <span className="grid place-items-center">
        <span className={cn("col-start-1 row-start-1 transition-opacity duration-150", pending && "opacity-0")}>{children}</span>
        {pending && (
          <span aria-hidden className="col-start-1 row-start-1 size-4 animate-spin rounded-full border-2 border-current border-t-transparent [animation-duration:600ms]" />
        )}
      </span>
    </Button>
  );
}
