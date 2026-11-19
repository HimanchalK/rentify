import Link from "next/link";
import { notFound } from "next/navigation";
import { StatusBadge } from "@/components/bookings/status-badge";
import { ReviewForm } from "@/components/reviews/review-form";
import { StarRating } from "@/components/reviews/star-rating";
import { Card, CardContent } from "@/components/ui/card";
import { findBookingForParticipant } from "@/db/queries/bookings";
import { findReviewByReviewer } from "@/db/queries/reviews";
import { requireUser } from "@/lib/auth/guards";
import { formatDate, isOverdue } from "@/lib/dates";

export const metadata = { title: "Booking | Rentify" };

const DEPOSIT_LABELS: Record<string, string> = {
  held: "Held",
  refunded: "Refunded in full",
  partially_refunded: "Partly refunded",
  forfeited: "Kept by the owner",
};

// Timestamps (handover, return, settle) in the laptop's local time.
function when(value: Date | null): string {
  return value ? value.toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" }) : "-";
}

const rs = (value: string | null) => `Rs ${Number(value ?? 0).toLocaleString()}`;

// RET-2: one booking, seen by its renter or the item's owner. Anyone else gets a 404,
// because the query only returns the row when the user takes part in the booking.
export default async function BookingDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ ok?: string }>;
}) {
  const user = await requireUser();
  const [{ id }, { ok }] = await Promise.all([params, searchParams]);
  if (!/^\d{1,18}$/.test(id)) notFound();

  const booking = await findBookingForParticipant(id, user.id);
  if (!booking) notFound();

  const isOwner = booking.ownerId === user.id;
  // REV-1: once completed, each side may review the other person once.
  const myReview = booking.status === "completed" ? await findReviewByReviewer(booking.id, user.id) : null;
  const otherName = isOwner ? booking.renterName : booking.ownerName;
  const rows: [string, React.ReactNode][] = [
    ["Dates", `${formatDate(booking.startDate)} to ${formatDate(booking.endDate)}`],
    ["Total price", rs(booking.totalPrice)],
    ["Owner", booking.ownerName],
    ["Renter", booking.renterName],
    ["Handed over", when(booking.handedOverAt)],
    ["Returned", when(booking.returnedAt)],
  ];
  if (booking.returnNote) rows.push(["Condition on return", booking.returnNote]);

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 py-8">
      <Link href={isOwner ? "/dashboard" : "/bookings"} className="text-sm underline underline-offset-4">
        Back to {isOwner ? "dashboard" : "my bookings"}
      </Link>

      {ok === "reviewed" && <p className="rounded-lg border bg-muted p-3 text-sm">Thanks, your review is posted.</p>}

      <div className="flex flex-wrap items-center gap-3">
        <h1 className="font-heading text-2xl font-bold">
          <Link href={`/items/${booking.itemId}`} className="hover:underline">{booking.itemTitle}</Link>
        </h1>
        <StatusBadge status={booking.status} overdue={isOverdue(booking.status, booking.endDate)} />
      </div>

      <Card>
        <CardContent className="p-4">
          <dl className="grid grid-cols-[10rem_1fr] gap-x-4 gap-y-2 text-sm">
            {rows.map(([label, value]) => (
              <div key={label} className="contents">
                <dt className="text-muted-foreground">{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </CardContent>
      </Card>

      <section className="space-y-2">
        <h2 className="font-heading text-lg font-semibold">Security deposit</h2>
        {booking.depositStatus ? (
          <Card>
            <CardContent className="p-4">
              <dl className="grid grid-cols-[10rem_1fr] gap-x-4 gap-y-2 text-sm">
                <dt className="text-muted-foreground">Amount</dt>
                <dd>{rs(booking.depositAmount)}</dd>
                <dt className="text-muted-foreground">Status</dt>
                <dd>{DEPOSIT_LABELS[booking.depositStatus]}</dd>
                {booking.depositStatus !== "held" && (
                  <>
                    <dt className="text-muted-foreground">Returned to renter</dt>
                    <dd>{rs(booking.depositRefunded)}</dd>
                    <dt className="text-muted-foreground">Settled</dt>
                    <dd>{when(booking.depositSettledAt)}</dd>
                  </>
                )}
                {booking.depositReason && (
                  <>
                    <dt className="text-muted-foreground">Owner&apos;s reason</dt>
                    <dd>{booking.depositReason}</dd>
                  </>
                )}
              </dl>
            </CardContent>
          </Card>
        ) : (
          <p className="text-sm text-muted-foreground">
            No deposit yet. It is held once the owner approves the booking.
          </p>
        )}
      </section>

      {booking.status === "completed" && (
        <section className="space-y-2">
          <h2 className="font-heading text-lg font-semibold">Your review</h2>
          {myReview ? (
            <Card>
              <CardContent className="space-y-1 p-4 text-sm">
                <p>You rated {otherName} <StarRating value={myReview.rating} /></p>
                {myReview.comment && <p className="text-muted-foreground">{myReview.comment}</p>}
              </CardContent>
            </Card>
          ) : (
            <ReviewForm bookingId={booking.id} revieweeName={otherName} />
          )}
        </section>
      )}
    </main>
  );
}
