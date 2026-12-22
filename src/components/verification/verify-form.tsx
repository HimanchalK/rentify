"use client";

import { useActionState } from "react";
import { submitVerificationAction } from "@/app/profile/verify/actions";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input, inputClassName } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DOCUMENT_TYPES, DOCUMENT_TYPE_LABELS } from "@/lib/validation/verification";
import type { FormState } from "@/types/forms";

const initialState: FormState = {};

export function VerifyForm() {
  const [state, formAction, pending] = useActionState(submitVerificationAction, initialState);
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
        <Label htmlFor="document">Photo of the document (JPG or PNG, up to 5 MB)</Label>
        <Input id="document" name="document" type="file" accept="image/png,image/jpeg" required />
        {errors.document && <p className="text-sm text-destructive">{errors.document[0]}</p>}
      </div>

      <div className="flex justify-end">
        <Button type="submit" className="w-full sm:w-auto" disabled={pending}>
          {pending ? "Submitting..." : "Submit for review"}
        </Button>
      </div>
    </form>
  );
}
