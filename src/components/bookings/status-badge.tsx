import { Badge, type BadgeTone } from "@/components/ui/badge";
import { isExpired, isOverdue } from "@/lib/dates";
import type { BookingDetail, BookingStatus, DepositStatus } from "@/types/models";

const STATUS: Record<BookingStatus | "overdue" | "expired", { tone: BadgeTone; label: string }> = {
  pending: { tone: "amber", label: "Waiting for owner" },
  approved: { tone: "sky", label: "Approved" },
  active: { tone: "emerald", label: "Out on rent" },
  completed: { tone: "neutral", label: "Completed" },
  rejected: { tone: "neutral", label: "Rejected" },
  cancelled: { tone: "neutral", label: "Cancelled" },
  expired: { tone: "neutral", label: "Expired" },
  overdue: { tone: "destructive", label: "Overdue" },
};

// What a deposit's status is called, in lists and on the booking's own page.
export const DEPOSIT_LABELS: Record<DepositStatus, string> = {
  held: "Not settled yet",
  refunded: "Refunded in full",
  partially_refunded: "Partly refunded",
  forfeited: "Kept by the owner",
};

// Overdue (BR-16) and expired (BR-17) are not stored statuses; they follow from the dates.
export function StatusBadge({ booking }: { booking: Pick<BookingDetail, "status" | "startDate" | "endDate"> }) {
  const { tone, label } = STATUS[
    isOverdue(booking.status, booking.endDate) ? "overdue"
    : isExpired(booking.status, booking.startDate) ? "expired"
    : booking.status
  ];
  return <Badge tone={tone} dot>{label}</Badge>;
}
