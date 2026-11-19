import { VerifyForm } from "@/components/verification/verify-form";
import { formatDateTime } from "@/lib/dates";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { findLatestRequestForUser } from "@/db/queries/verifications";
import { requireUser } from "@/lib/auth/guards";
import { DOCUMENT_TYPE_LABELS } from "@/lib/validation/verification";

export const metadata = { title: "Verify your account | Rentify" };

export default async function VerifyPage({
  searchParams,
}: {
  searchParams: Promise<{ required?: string }>;
}) {
  const user = await requireUser();
  const { required } = await searchParams;
  const latest = await findLatestRequestForUser(user.id);

  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-4 px-4 py-8">
      {required && !user.isVerified && (
        <p role="alert" className="rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm">
          You need a verified account to list or book items. Submit your ID below to get verified.
        </p>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="font-heading text-title font-semibold tracking-tight">Account verification</CardTitle>
          <CardDescription>
            We check an ID document so owners and renters can trust each other.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {user.isVerified ? (
            <p className="rounded-md bg-primary/10 px-3 py-2 text-sm text-primary">Your account is verified. You can list items and book items.</p>
          ) : latest?.status === "pending" ? (
            <p>
              Your {DOCUMENT_TYPE_LABELS[latest.documentType].toLowerCase()} was submitted on{" "}
              {formatDateTime(latest.submittedAt)} and is waiting for an admin to review it.
            </p>
          ) : (
            <>
              {latest?.status === "rejected" && (
                <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive break-words">
                  Your last request was rejected: {latest.adminNote}. You can submit a new document.
                </p>
              )}
              <VerifyForm />
            </>
          )}
        </CardContent>
      </Card>
    </main>
  );
}
