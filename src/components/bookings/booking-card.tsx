import Link from "next/link";
import { Card } from "@/components/ui/card";
import { formatDateRange, isOverdue } from "@/lib/dates";
import { formatRs } from "@/lib/money";
import type { BookingDetail } from "@/types/models";

// A booking the owner has to act on, with a big photo: a new request or a late return.
// Everything else on the dashboard uses the smaller BookingRow.
export function BookingCard({ booking, tag, actions, footer }: {
  booking: BookingDetail;
  tag: string;
  actions?: React.ReactNode;
  footer?: React.ReactNode;
}) {
  const late = isOverdue(booking.status, booking.endDate);
  return (
    <Card className="gap-0 rounded-2xl py-0">
      <div className="relative">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={booking.itemImage ?? "/placeholder.svg"} alt="" className="aspect-[2/1] w-full bg-muted object-cover" />
        <span className={`absolute top-3 left-3 rounded-full px-3 py-1 text-sm font-semibold shadow-sm ${late ? "bg-destructive text-white dark:text-black" : "bg-background text-foreground"}`}>
          {tag}
        </span>
      </div>
      <div className="space-y-4 p-5">
        <div className="space-y-0.5">
          <h3 className="text-lg font-bold tracking-tight break-words">
            <Link href={`/items/${booking.itemId}`} className="hover:underline">{booking.itemTitle}</Link>
          </h3>
          <p className="break-words text-muted-foreground">
            {late ? "With" : "For"} {booking.renterName}, {formatDateRange(booking.startDate, booking.endDate)}
          </p>
          <p>
            {booking.depositStatus ? `Deposit held: ${formatRs(booking.depositAmount ?? 0)}` : `You earn: ${formatRs(booking.totalPrice)}`}
            {" "}
            <Link href={`/bookings/${booking.id}`} className="ml-2 font-medium underline decoration-border underline-offset-4 hover:decoration-foreground">Details</Link>
          </p>
        </div>
        {actions && <div className="grid auto-cols-fr grid-flow-col gap-2 [&_button]:w-full">{actions}</div>}
      </div>
      {footer}
    </Card>
  );
}
