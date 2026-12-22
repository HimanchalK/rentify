"use client";

import { useActionState } from "react";
import { submitVerificationAction } from "@/app/profile/verify/actions";
import { PhotoInput } from "@/components/photos/photo-input";
import { SubmitButton } from "@/components/ui/submit-button";
import { useErrorToast } from "@/components/ui/use-error-toast";
import { inputClassName } from "@/components/ui/input";
import { Field } from "@/components/ui/field";
import { DOCUMENT_TYPES, DOCUMENT_TYPE_LABELS } from "@/lib/validation/verification";
import type { FormState } from "@/types/forms";

const initialState: FormState = {};

export function VerifyForm() {
  const [state, formAction] = useActionState(submitVerificationAction, initialState);
  useErrorToast(state);
  const errors = state.fieldErrors ?? {};

  return (
    <form action={formAction} className="space-y-5">

      <Field id="documentType" label="Document type" error={errors.documentType}>
        <select
          id="documentType"
          name="documentType"
          defaultValue=""
          required
          className={inputClassName}
        >
          <option value="" disabled>Choose a document</option>
          {DOCUMENT_TYPES.map((type) => (
            <option key={type} value={type}>{DOCUMENT_TYPE_LABELS[type]}</option>
          ))}
        </select>
      </Field>

      <Field id="document" label="Photo of the document" error={errors.document}>
        <PhotoInput id="document" maxSide={2000} required hintId="document-hint" />
        <p id="document-hint" className="text-sm text-muted-foreground">JPG or PNG. Make sure all the text can be read.</p>
      </Field>

      <div className="flex justify-end">
        <SubmitButton className="w-full sm:w-auto">
          Submit for review
        </SubmitButton>
      </div>
    </form>
  );
}
