import type { BookingStatus } from "@/types/models";

const STYLES: Record<BookingStatus | "overdue", string> = {
  pending: "bg-amber-100 text-amber-900",
  approved: "bg-sky-100 text-sky-900",
  active: "bg-emerald-100 text-emerald-900",
  completed: "bg-muted text-muted-foreground",
  rejected: "bg-muted text-muted-foreground",
  cancelled: "bg-muted text-muted-foreground",
  overdue: "bg-destructive/15 text-destructive",
};

const LABELS: Record<BookingStatus | "overdue", string> = {
  pending: "Waiting for owner",
  approved: "Approved",
  active: "Out on rent",
  completed: "Completed",
  rejected: "Rejected",
  cancelled: "Cancelled",
  overdue: "Overdue",
};

export function StatusBadge({ status, overdue = false }: { status: BookingStatus; overdue?: boolean }) {
  const key = overdue ? "overdue" : status;
  return (
    <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${STYLES[key]}`}>
      {LABELS[key]}
    </span>
  );
}
