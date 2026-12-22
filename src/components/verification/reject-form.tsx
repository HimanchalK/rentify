import { rejectAction } from "@/app/admin/verifications/actions";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function RejectForm({ requestId, error }: { requestId: string; error?: string }) {
  return (
    <form action={rejectAction} className="flex flex-col gap-2 sm:flex-row sm:items-start">
      <input type="hidden" name="requestId" value={requestId} />
      <div className="flex-1 space-y-2">
        <Input
          name="note"
          placeholder="Reason for rejecting"
          aria-label="Reason for rejecting"
          required
          minLength={3}
          maxLength={500}
        />
        {error && <Alert tone="error">{error}</Alert>}
      </div>
      <Button type="submit" variant="outline" className="sm:min-w-28">Reject</Button>
    </form>
  );
}
