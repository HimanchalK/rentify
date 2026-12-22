import { useActionState, useEffect } from "react";
import { toast } from "sonner";
import type { FormState } from "@/types/forms";

// Connects a form to its Server Action: what to submit to, the errors per field, and what was
// typed, to put back after a mistake. A general error is shown as a toast. Every submit returns
// a new `state` object, so the same mistake made twice is reported twice.
export function useFormAction(action: (prev: FormState, formData: FormData) => Promise<FormState>) {
  const [state, formAction] = useActionState<FormState, FormData>(action, {});
  useEffect(() => {
    if (state.error) toast.error(state.error);
  }, [state]);
  return { formAction, errors: state.fieldErrors ?? {}, values: state.values };
}
