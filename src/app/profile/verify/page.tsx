import { VerifyForm } from "@/components/verification/verify-form";
import { formatDateTime } from "@/lib/dates";
import { Page, PageHeader } from "@/components/layout/page";
import { Alert } from "@/components/ui/alert";
import { FlashToast } from "@/components/ui/flash-toast";
import { Card, CardContent } from "@/components/ui/card";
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
    <Page width="form">
      <PageHeader
        title="Account verification"
        description="We check an ID document so owners and renters can trust each other."
      />

      <FlashToast
        param="required"
        tone="info"
        message={required && !user.isVerified ? "You need a verified account to list or book items. Submit your ID below to get verified." : undefined}
      />

      <Card>
        <CardContent className="space-y-4">
          {user.isVerified ? (
            <Alert tone="success">Your account is verified. You can list items and book items.</Alert>
          ) : latest?.status === "pending" ? (
            <p>
              Your {DOCUMENT_TYPE_LABELS[latest.documentType].toLowerCase()} was submitted on{" "}
              {formatDateTime(latest.submittedAt)} and is waiting for an admin to review it.
            </p>
          ) : (
            <>
              {latest?.status === "rejected" && (
                <Alert tone="error">
                  Your last request was rejected: {latest.adminNote}. You can submit a new document.
                </Alert>
              )}
              <VerifyForm />
            </>
          )}
        </CardContent>
      </Card>
    </Page>
  );
}
