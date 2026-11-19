import { RejectForm } from "@/components/verification/reject-form";
import { formatDateTime } from "@/lib/dates";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6 px-4 py-8">
      <h1 className="font-heading text-title font-semibold tracking-tight">Verification requests</h1>

      {message && !erroredId && (
        <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{message}</p>
      )}

      {requests.length === 0 ? (
        <EmptyState title="All caught up">No requests are waiting for review.</EmptyState>
      ) : (
        requests.map((request) => (
          <Card key={request.id}>
            <CardHeader>
              <CardTitle className="min-w-0 text-base font-semibold break-words">
                {request.userFullName} <span className="text-sm font-normal break-all text-muted-foreground">({request.userEmail})</span>
              </CardTitle>
              <p className="text-sm text-muted-foreground">
                {DOCUMENT_TYPE_LABELS[request.documentType]}, submitted {formatDateTime(request.submittedAt)}
              </p>
            </CardHeader>
            <CardContent className="space-y-4">
              <a href={`/admin/verifications/${request.id}/document`} target="_blank" rel="noreferrer">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`/admin/verifications/${request.id}/document`}
                  alt={`ID document of ${request.userFullName}`}
                  className="max-h-64 rounded-md border bg-muted"
                />
              </a>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
                <form action={approveAction}>
                  <input type="hidden" name="requestId" value={request.id} />
                  <Button type="submit">Approve</Button>
                </form>
                <div className="flex-1">
                  <RejectForm
                    requestId={request.id}
                    error={erroredId === request.id ? message : undefined}
                  />
                </div>
              </div>
            </CardContent>
          </Card>
        ))
      )}
    </main>
  );
}
