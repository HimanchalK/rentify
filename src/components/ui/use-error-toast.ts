import { useEffect } from "react";
import { toast } from "sonner";
import type { FormState } from "@/types/forms";

// Shows a form's general error as a toast. Every submit returns a new `state` object, so the
// same mistake made twice is reported twice. Errors about one field stay next to that field.
export function useErrorToast(state: FormState) {
  useEffect(() => {
    if (state.error) toast.error(state.error);
  }, [state]);
}
