import type { BookingStatus } from "@/types/models";

// Soft tint + thin ring of the same colour; a dot carries the colour for quick scanning.
const STYLES: Record<BookingStatus | "overdue", string> = {
  pending: "bg-amber-50 text-amber-800 ring-amber-600/20 dark:bg-amber-400/10 dark:text-amber-300 dark:ring-amber-400/20",
  approved: "bg-sky-50 text-sky-800 ring-sky-600/20 dark:bg-sky-400/10 dark:text-sky-300 dark:ring-sky-400/20",
  active: "bg-emerald-50 text-emerald-800 ring-emerald-600/20 dark:bg-emerald-400/10 dark:text-emerald-300 dark:ring-emerald-400/20",
  completed: "bg-muted text-muted-foreground ring-border",
  rejected: "bg-muted text-muted-foreground ring-border",
  cancelled: "bg-muted text-muted-foreground ring-border",
  overdue: "bg-destructive/10 text-destructive ring-destructive/20",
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
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset ${STYLES[key]}`}>
      <span aria-hidden className="size-1.5 rounded-full bg-current" />
      {LABELS[key]}
    </span>
  );
}
