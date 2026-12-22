import Link from "next/link";
import { StatusBadge } from "@/components/bookings/status-badge";
import { Card, CardContent } from "@/components/ui/card";
import { formatDate, isOverdue } from "@/lib/dates";
import { formatRs } from "@/lib/money";
import type { BookingDetail } from "@/types/models";

// One booking, shown the same way on the renter's page and the owner's dashboard.
// `actions` holds the buttons for this booking, always on the right, main one last.
// `footer` is for something bigger, like the settle form: it gets the full width below.
export function BookingRow({
  booking,
  counterpartyLabel,
  actions,
  footer,
}: {
  booking: BookingDetail;
  counterpartyLabel: string;
  actions?: React.ReactNode;
  footer?: React.ReactNode;
}) {
  const overdue = isOverdue(booking.status, booking.endDate);

  return (
    <Card className="gap-0 py-0 transition-shadow duration-200 ease-out hover:shadow-md hover:shadow-black/5">
      <CardContent className="flex flex-col gap-4 p-4 sm:p-5 md:flex-row md:items-center">
        <div className="flex min-w-0 flex-1 items-start gap-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={booking.itemImage ?? "/placeholder.svg"} alt=""
               className="size-20 shrink-0 rounded-md sm:size-24 bg-muted object-cover" />

          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Link href={`/items/${booking.itemId}`} className="min-w-0 font-medium break-words hover:underline">
                {booking.itemTitle}
              </Link>
              <StatusBadge status={booking.status} overdue={overdue} />
            </div>

            <p className="text-sm text-muted-foreground">
              {formatDate(booking.startDate)} to {formatDate(booking.endDate)} ·
              {" "}<span className="whitespace-nowrap">{formatRs(booking.totalPrice)} total</span>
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

        </div>

        {/* Equal columns, so the buttons are always the same size. */}
        {actions && (
          <div className="grid shrink-0 auto-cols-fr grid-flow-col gap-2 [&_button]:w-full md:[&_button]:min-w-28">{actions}</div>
        )}
      </CardContent>
      {footer}
    </Card>
  );
}
