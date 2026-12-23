import Link from "next/link";
import { notFound } from "next/navigation";
import { DEPOSIT_LABELS, StatusBadge } from "@/components/bookings/status-badge";
import { ReviewForm } from "@/components/reviews/review-form";
import { StarRating } from "@/components/reviews/star-rating";
import { Page, PageHeader, Section } from "@/components/layout/page";
import { FlashToast } from "@/components/ui/flash-toast";
import { Card, CardContent } from "@/components/ui/card";
import { findBookingForParticipant } from "@/db/queries/bookings";
import { findReviewByReviewer } from "@/db/queries/reviews";
import { requireUser } from "@/lib/auth/guards";
import { formatDate, formatDateTime } from "@/lib/dates";
import { formatRs } from "@/lib/money";
import { idSchema } from "@/lib/validation/id";

export const metadata = { title: "Booking | Rentify" };

const when = (value: Date | null) => (value ? formatDateTime(value) : "-");

type Row = [label: string, value: string];

// A card with one label and value per line.
function Details({ rows }: { rows: Row[] }) {
  return (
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
  );
}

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
  if (!idSchema.safeParse(id).success) notFound();

  const booking = await findBookingForParticipant(id, user.id);
  if (!booking) notFound();

  const isOwner = booking.ownerId === user.id;
  // REV-1: once completed, each side may review the other person once.
  const myReview = booking.status === "completed" ? await findReviewByReviewer(booking.id, user.id) : null;
  const otherName = isOwner ? booking.renterName : booking.ownerName;
  const rows: Row[] = [
    ["Dates", `${formatDate(booking.startDate)} to ${formatDate(booking.endDate)}`],
    ["Total price", formatRs(booking.totalPrice)],
    ["Owner", booking.ownerName],
    ["Renter", booking.renterName],
    ["Handed over", when(booking.handedOverAt)],
    ["Returned", when(booking.returnedAt)],
  ];
  if (booking.returnNote) rows.push(["Condition on return", booking.returnNote]);

  // BR-19: the query gives an email only while the booking is approved or active.
  const otherEmail = isOwner ? booking.renterEmail : booking.ownerEmail;
  const otherPhone = isOwner ? booking.renterPhone : booking.ownerPhone;

  const deposit: Row[] = [];
  if (booking.depositStatus) {
    deposit.push(["Amount", formatRs(booking.depositAmount ?? 0)], ["Status", DEPOSIT_LABELS[booking.depositStatus]]);
    if (booking.depositStatus !== "held") {
      deposit.push(["Returned to renter", formatRs(booking.depositRefunded ?? 0)], ["Settled", when(booking.depositSettledAt)]);
    }
    if (booking.depositReason) deposit.push(["Owner's reason", booking.depositReason]);
  }

  return (
    <Page width="form">
      <PageHeader
        back={isOwner ? { href: "/dashboard", label: "Back to dashboard" } : { href: "/bookings", label: "Back to my bookings" }}
        title={<Link href={`/items/${booking.itemId}`} className="hover:underline">{booking.itemTitle}</Link>}
        action={<StatusBadge booking={booking} />}
      />

      <FlashToast param="ok" tone="success" message={ok === "reviewed" ? "Thanks, your review is posted." : undefined} />

      <Details rows={rows} />

      {otherEmail && (
        <Section title={`Contact ${otherName}`}>
          <p className="text-sm text-muted-foreground">Agree on when and where to meet for the hand-over and the return.</p>
          <Details rows={[["Phone", otherPhone ?? "Not given"], ["Email", otherEmail]]} />
        </Section>
      )}

      <Section title="Security deposit">
        {deposit.length > 0 ? (
          <>
            <Details rows={deposit} />
            {booking.depositStatus === "held" && (
              <p className="text-sm text-muted-foreground">
                The renter pays this to the owner at hand-over. The owner keeps it until the item is returned. Rentify does not take any money.
              </p>
            )}
          </>
        ) : (
          <p className="text-sm text-muted-foreground">
            {formatRs(booking.securityDeposit)} was agreed for this request. It is only paid if the owner approves,
            directly to the owner at hand-over.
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
