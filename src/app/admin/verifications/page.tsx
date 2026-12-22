import { RejectForm } from "@/components/verification/reject-form";
import { formatDateTime } from "@/lib/dates";
import { SubmitButton } from "@/components/ui/submit-button";
import { Page, PageHeader } from "@/components/layout/page";
import { FlashToast } from "@/components/ui/flash-toast";
import { Card, CardContent } from "@/components/ui/card";
import { listPendingRequests } from "@/db/queries/verifications";
import { requireRole } from "@/lib/auth/guards";
import { DOCUMENT_TYPE_LABELS } from "@/lib/validation/verification";
import { approveAction } from "./actions";
import { EmptyState } from "@/components/layout/empty-state";


const ERRORS: Record<string, string> = {
  reason: "Give a short reason for rejecting.",
  reviewed: "That request was already reviewed.",
  invalid: "That request could not be found.",
};

// No page-specific title on purpose: a non-admin's 404 response would still carry it
// and hint that the page exists. The root title "Rentify" is used instead.
export default async function AdminVerificationsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; request?: string }>;
}) {
  await requireRole("admin"); // anyone else gets a 404
  const [requests, { error, request: erroredId }] = await Promise.all([
    listPendingRequests(),
    searchParams,
  ]);
  const message = error ? (ERRORS[error] ?? "Something went wrong.") : undefined;

  return (
    <Page>
      <PageHeader title="Verification requests" description="Check each ID document, then approve it or reject it with a reason." />

      {/* An error about one request is shown at that request instead, next to its field. */}
      <FlashToast param="error" tone="error" message={erroredId ? undefined : message} />

      {requests.length === 0 ? (
        <EmptyState title="All caught up">No requests are waiting for review.</EmptyState>
      ) : (
        requests.map((request) => (
          <Card key={request.id} className="gap-0 py-0">
            <CardContent className="flex flex-col gap-5 p-5 sm:flex-row">
              <a href={`/admin/verifications/${request.id}/document`} target="_blank" rel="noreferrer"
                 className="shrink-0 rounded-md outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`/admin/verifications/${request.id}/document`}
                  alt={`ID document of ${request.userFullName}`}
                  className="h-48 w-full rounded-md border bg-muted object-contain sm:w-72"
                />
              </a>
              <div className="min-w-0 space-y-1 text-sm">
                <h2 className="text-base font-semibold break-words">{request.userFullName}</h2>
                <p className="break-all text-muted-foreground">{request.userEmail}</p>
                <p className="pt-2">{DOCUMENT_TYPE_LABELS[request.documentType]}</p>
                <p className="text-muted-foreground">Submitted {formatDateTime(request.submittedAt)}</p>
                <p className="pt-2 text-muted-foreground">Click the photo to open it full size.</p>
              </div>
            </CardContent>
            <div className="flex flex-col gap-2 border-t bg-muted/40 p-4 sm:flex-row sm:items-start sm:px-5">
              <div className="min-w-0 flex-1">
                <RejectForm
                  requestId={request.id}
                  error={erroredId === request.id ? message : undefined}
                />
              </div>
              <form action={approveAction} className="[&_button]:w-full sm:[&_button]:min-w-28">
                <input type="hidden" name="requestId" value={request.id} />
                <SubmitButton>Approve</SubmitButton>
              </form>
            </div>
          </Card>
        ))
      )}
    </Page>
  );
}
