import Link from "next/link";
import { notFound } from "next/navigation";
import { StatusBadge } from "@/components/bookings/status-badge";
import { ReviewForm } from "@/components/reviews/review-form";
import { StarRating } from "@/components/reviews/star-rating";
import { Page, PageHeader, Section } from "@/components/layout/page";
import { FlashToast } from "@/components/ui/flash-toast";
import { Card, CardContent } from "@/components/ui/card";
import { findBookingForParticipant } from "@/db/queries/bookings";
import { findReviewByReviewer } from "@/db/queries/reviews";
import { requireUser } from "@/lib/auth/guards";
import { formatDate, formatDateTime, isOverdue } from "@/lib/dates";
import { formatRs } from "@/lib/money";

export const metadata = { title: "Booking | Rentify" };

const DEPOSIT_LABELS: Record<string, string> = {
  held: "Held",
  refunded: "Refunded in full",
  partially_refunded: "Partly refunded",
  forfeited: "Kept by the owner",
};

const when = (value: Date | null) => (value ? formatDateTime(value) : "-");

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
    ["Total price", formatRs(booking.totalPrice)],
    ["Owner", booking.ownerName],
    ["Renter", booking.renterName],
    ["Handed over", when(booking.handedOverAt)],
    ["Returned", when(booking.returnedAt)],
  ];
  if (booking.returnNote) rows.push(["Condition on return", booking.returnNote]);

  return (
    <Page width="form">
      <PageHeader
        back={isOwner ? { href: "/dashboard", label: "Back to dashboard" } : { href: "/bookings", label: "Back to my bookings" }}
        title={<Link href={`/items/${booking.itemId}`} className="hover:underline">{booking.itemTitle}</Link>}
        action={<StatusBadge status={booking.status} overdue={isOverdue(booking.status, booking.endDate)} />}
      />

      <FlashToast param="ok" tone="success" message={ok === "reviewed" ? "Thanks, your review is posted." : undefined} />

      <Card className="py-0">
        <CardContent className="p-5">
          <dl className="grid grid-cols-[minmax(0,9rem)_minmax(0,1fr)] gap-x-4 gap-y-3 text-sm [&_dd]:break-words">
            {rows.map(([label, value]) => (
              <div key={label} className="contents">
                <dt className="text-muted-foreground">{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </CardContent>
      </Card>

      <Section title="Security deposit">
        {booking.depositStatus ? (
          <Card className="py-0">
            <CardContent className="p-5">
              <dl className="grid grid-cols-[minmax(0,9rem)_minmax(0,1fr)] gap-x-4 gap-y-3 text-sm [&_dd]:break-words">
                <dt className="text-muted-foreground">Amount</dt>
                <dd>{formatRs(booking.depositAmount ?? 0)}</dd>
                <dt className="text-muted-foreground">Status</dt>
                <dd>{DEPOSIT_LABELS[booking.depositStatus]}</dd>
                {booking.depositStatus !== "held" && (
                  <>
                    <dt className="text-muted-foreground">Returned to renter</dt>
                    <dd>{formatRs(booking.depositRefunded ?? 0)}</dd>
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
      </Section>

      {booking.status === "completed" && (
        <Section title="Your review">
          {myReview ? (
            <Card className="py-0">
              <CardContent className="space-y-1 p-5 text-sm">
                <p>You rated {otherName} <StarRating value={myReview.rating} /></p>
                {myReview.comment && <p className="whitespace-pre-line break-words text-muted-foreground">{myReview.comment}</p>}
              </CardContent>
            </Card>
          ) : (
            <ReviewForm bookingId={booking.id} revieweeName={otherName} />
          )}
        </Section>
      )}
    </Page>
  );
}
