"use client";

import { useActionState } from "react";
import { submitVerificationAction } from "@/app/profile/verify/actions";
import { PhotoInput } from "@/components/photos/photo-input";
import { Alert } from "@/components/ui/alert";
import { SubmitButton } from "@/components/ui/submit-button";
import { inputClassName } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DOCUMENT_TYPES, DOCUMENT_TYPE_LABELS } from "@/lib/validation/verification";
import type { FormState } from "@/types/forms";

const initialState: FormState = {};

export function VerifyForm() {
  const [state, formAction] = useActionState(submitVerificationAction, initialState);
  const errors = state.fieldErrors ?? {};

  return (
    <form action={formAction} className="space-y-5">
      {state.error && (
        <Alert tone="error">{state.error}</Alert>
      )}

      <div className="space-y-2">
        <Label htmlFor="documentType">Document type</Label>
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
        {errors.documentType && <p className="text-sm text-destructive">{errors.documentType[0]}</p>}
      </div>

      <div className="space-y-2">
        <Label htmlFor="document">Photo of the document</Label>
        <PhotoInput id="document" maxSide={2000} required hintId="document-hint" />
        <p id="document-hint" className="text-sm text-muted-foreground">JPG or PNG. Make sure all the text can be read.</p>
        {errors.document && <p className="text-sm text-destructive">{errors.document[0]}</p>}
      </div>

      <div className="flex justify-end">
        <SubmitButton className="w-full sm:w-auto">
          Submit for review
        </SubmitButton>
      </div>
    </form>
  );
}
