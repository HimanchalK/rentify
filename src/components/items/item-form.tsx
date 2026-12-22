"use client";

import { useActionState } from "react";
import { PhotoInput } from "@/components/photos/photo-input";
import { SubmitButton } from "@/components/ui/submit-button";
import { useErrorToast } from "@/components/ui/use-error-toast";
import { Input, inputClassName, textareaClassName } from "@/components/ui/input";
import { Field } from "@/components/ui/field";
import { CONDITIONS, CONDITION_LABELS } from "@/lib/validation/item";
import type { Category, ItemDetail } from "@/types/models";
import type { FormState } from "@/types/forms";

const initialState: FormState = {};

type Props = {
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
  categories: Category[];
  item?: ItemDetail; // present when editing
  submitLabel: string;
};

export function ItemForm({ action, categories, item, submitLabel }: Props) {
  const [state, formAction] = useActionState(action, initialState);
  useErrorToast(state);
  const errors = state.fieldErrors ?? {};
  // After a failed submit, show what was typed; otherwise the item's saved values.
  const value = (name: keyof NonNullable<FormState["values"]>, fallback?: string | number) =>
    state.values?.[name] ?? (fallback !== undefined ? String(fallback) : "");

  // The two dropdowns also use their value as `key`: React only applies a <select>'s
  // defaultValue when it is created, so a new key makes it show the value again.

  // No encType on the form: with a Server Action, React sends it (files included) as
  // multipart/form-data by itself, and warns if encType is set by hand.
  return (
    <form action={formAction} className="space-y-5">
      {item && <input type="hidden" name="itemId" value={item.id} />}

      <Field id="title" label="Title" error={errors.title}>
        <Input id="title" name="title" defaultValue={value("title", item?.title)} required maxLength={120} />
      </Field>

      <Field id="description" label="Description" error={errors.description}>
        <textarea
          id="description"
          name="description"
          rows={4}
          maxLength={2000}
          defaultValue={value("description", item?.description)}
          className={textareaClassName}
        />
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="categoryId" label="Category" error={errors.categoryId}>
          <select key={value("categoryId")} id="categoryId" name="categoryId" required className={inputClassName}
                  defaultValue={value("categoryId", item?.categoryId)}>
            <option value="" disabled>Choose a category</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </Field>

        <Field id="condition" label="Condition" error={errors.condition}>
          <select key={value("condition")} id="condition" name="condition" required className={inputClassName}
                  defaultValue={value("condition", item?.condition)}>
            <option value="" disabled>Choose the condition</option>
            {CONDITIONS.map((c) => <option key={c} value={c}>{CONDITION_LABELS[c]}</option>)}
          </select>
        </Field>

        <Field id="pricePerDay" label="Price per day (Rs)" error={errors.pricePerDay}>
          <Input id="pricePerDay" name="pricePerDay" type="number" min="1" step="1" required
                 defaultValue={value("pricePerDay", item?.pricePerDay)} />
        </Field>

        <Field id="securityDeposit" label="Security deposit (Rs)" error={errors.securityDeposit}>
          <Input id="securityDeposit" name="securityDeposit" type="number" min="0" step="1" required
                 defaultValue={value("securityDeposit", item?.securityDeposit)} />
        </Field>
      </div>

      <Field id="city" label="City" error={errors.city}>
        <Input id="city" name="city" required maxLength={80} defaultValue={value("city", item?.city)} />
      </Field>

      <Field id="images" label={item ? "Replace photos (optional)" : "Photos"} error={errors.images}>
        <PhotoInput id="images" max={4} allowCrop maxSide={1600} hintId="images-hint" />
        <p id="images-hint" className="text-sm text-muted-foreground">
          JPG or PNG, up to 4. The first one is the main photo, shown here as it will look in search:
          press Adjust to move or zoom it. A plain background and good light work best.{item && " Leave this empty to keep the current photos."}
        </p>
      </Field>

      <div className="flex justify-end border-t pt-5">
        <SubmitButton className="w-full sm:w-auto">{submitLabel}</SubmitButton>
      </div>
    </form>
  );
}
