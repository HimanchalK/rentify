
// What a Server Action returns to its form (used with useActionState).
export type FormState = {
  error?: string; // a message for the whole form
  fieldErrors?: Record<string, string[] | undefined>; // messages per field
  values?: Record<string, string>; // what to put back in the inputs (never passwords)
};
