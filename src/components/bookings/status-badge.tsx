import { Badge, type BadgeTone } from "@/components/ui/badge";
import type { BookingStatus, DepositStatus } from "@/types/models";

const STATUS: Record<BookingStatus | "overdue", { tone: BadgeTone; label: string }> = {
  pending: { tone: "amber", label: "Waiting for owner" },
  approved: { tone: "sky", label: "Approved" },
  active: { tone: "emerald", label: "Out on rent" },
  completed: { tone: "neutral", label: "Completed" },
  rejected: { tone: "neutral", label: "Rejected" },
  cancelled: { tone: "neutral", label: "Cancelled" },
  overdue: { tone: "destructive", label: "Overdue" },
};

// What a deposit's status is called, in lists and on the booking's own page.
export const DEPOSIT_LABELS: Record<DepositStatus, string> = {
  held: "Held",
  refunded: "Refunded in full",
  partially_refunded: "Partly refunded",
  forfeited: "Kept by the owner",
};

export function StatusBadge({ status, overdue = false }: { status: BookingStatus; overdue?: boolean }) {
  const { tone, label } = STATUS[overdue ? "overdue" : status];
  return <Badge tone={tone} dot>{label}</Badge>;
}
