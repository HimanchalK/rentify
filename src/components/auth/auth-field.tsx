"use client";

import { useState, type ComponentProps } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Props = ComponentProps<typeof Input> & { id: string; label: string; error?: string };

// A label, an input and an error message. The input's name matches its id.
// Password fields get a Show/Hide button that only switches the input's type;
// the field's name and value are untouched, so the form submits the same either way.
export function AuthField({ id, label, error, ...inputProps }: Props) {
  const [shown, setShown] = useState(false);
  const isPassword = inputProps.type === "password";

  const input = (
    <Input
      id={id}
      name={id}
      aria-invalid={error ? true : undefined}
      {...inputProps}
      type={isPassword && shown ? "text" : inputProps.type}
      className={isPassword ? "pr-16" : undefined}
    />
  );

  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      {isPassword ? (
        <div className="relative">
          {input}
          <button
            type="button"
            onClick={() => setShown((s) => !s)}
            aria-controls={id}
            aria-pressed={shown}
            aria-label={`${shown ? "Hide" : "Show"} ${label.toLowerCase()}`}
            className="absolute inset-y-0 right-0 rounded-r-md px-3 text-sm font-medium text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            {shown ? "Hide" : "Show"}
          </button>
        </div>
      ) : (
        input
      )}
      {error && <p className="text-sm text-destructive">{error}</p>}
    </div>
  );
}
