import Link from "next/link";
import { StatusBadge } from "@/components/bookings/status-badge";
import { Card, CardContent } from "@/components/ui/card";
import { formatDate, isOverdue } from "@/lib/dates";
import { formatRs } from "@/lib/money";
import type { BookingDetail } from "@/types/models";

// One booking, shown the same way on the renter's page and the owner's dashboard.
// `actions` holds whatever buttons that page offers for this booking.
export function BookingRow({
  booking,
  counterpartyLabel,
  actions,
}: {
  booking: BookingDetail;
  counterpartyLabel: string;
  actions?: React.ReactNode;
}) {
  const overdue = isOverdue(booking.status, booking.endDate);

  return (
    <Card className="rounded-lg py-0 ring-border">
      <CardContent className="flex flex-col gap-4 p-4 sm:flex-row sm:items-start sm:p-5">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={booking.itemImage ?? "/placeholder.svg"} alt=""
             className="size-20 shrink-0 rounded-md bg-muted object-cover" />

        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Link href={`/items/${booking.itemId}`} className="font-medium break-words hover:underline">
              {booking.itemTitle}
            </Link>
            <StatusBadge status={booking.status} overdue={overdue} />
          </div>

          <p className="text-sm text-muted-foreground">
            {formatDate(booking.startDate)} to {formatDate(booking.endDate)} ·
            {" "}{formatRs(booking.totalPrice)} total
          </p>
          <p className="text-sm text-muted-foreground">
            {counterpartyLabel} ·{" "}
            <Link href={`/bookings/${booking.id}`} className="font-medium text-foreground underline decoration-border underline-offset-4 transition-colors hover:decoration-foreground">Details</Link>
          </p>

          {booking.depositStatus && Number(booking.depositAmount) === 0 && (
            <p className="text-xs text-muted-foreground">No deposit</p>
          )}
          {booking.depositStatus && Number(booking.depositAmount) > 0 && (
            <p className="line-clamp-2 text-xs text-muted-foreground" title={booking.depositReason ?? undefined}>
              Deposit {formatRs(booking.depositAmount ?? 0)}:{" "}
              {booking.depositStatus === "held" ? "held" : `${booking.depositStatus.replace("_", " ")}`}
              {booking.depositStatus !== "held" && Number(booking.depositRefunded) > 0 &&
                ` (${formatRs(booking.depositRefunded ?? 0)} returned)`}
              {booking.depositReason && ` · ${booking.depositReason}`}
            </p>
          )}

          {overdue && (
            <p className="text-xs text-destructive">
              This rental was due back on {formatDate(booking.endDate)}.
            </p>
          )}
        </div>

        {actions && <div className="flex flex-wrap gap-2 sm:flex-col">{actions}</div>}
      </CardContent>
    </Card>
  );
}
