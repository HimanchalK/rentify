import type { ComponentProps } from "react";
import { SubmitButton } from "@/components/ui/submit-button";

// A button that is a whole form: it sends `fields` as hidden inputs to a Server Action.
export function ActionButton({ action, fields, ...button }: {
  action: (formData: FormData) => Promise<void>;
  fields: Record<string, string>;
} & ComponentProps<typeof SubmitButton>) {
  return (
    <form action={action}>
      {Object.entries(fields).map(([name, value]) => <input key={name} type="hidden" name={name} value={value} />)}
      <SubmitButton {...button} />
    </form>
  );
}
