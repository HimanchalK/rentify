import { BookingCard } from "@/components/bookings/booking-card";
import { BookingRow } from "@/components/bookings/booking-row";
import { SettleForm } from "@/components/bookings/settle-form";
import { buttonVariants } from "@/components/ui/button";
import { ActionButton } from "@/components/ui/action-button";
import Link from "next/link";
import { FlashToast } from "@/components/ui/flash-toast";
import { Badge } from "@/components/ui/badge";
import { listBookingsForOwner, ownerSummary } from "@/db/queries/bookings";
import { listItemsByOwner } from "@/db/queries/items";
import { requireUser } from "@/lib/auth/guards";
import { countDays, formatDate, isExpired, isOverdue, todayISO } from "@/lib/dates";
import { cancelBookingAction } from "../bookings/actions";
import { approveBookingAction, handOverAction, rejectBookingAction } from "./actions";
import { EmptyState } from "@/components/layout/empty-state";
import { Page, PageHeader, Section } from "@/components/layout/page";
import { formatRs } from "@/lib/money";

export const metadata = { title: "Owner dashboard | Rentify" };

const MESSAGES: Record<string, string> = {
  approved: "Booking approved. Collect the deposit from the renter at hand-over.",
  rejected: "Request rejected.",
  "handed-over": "Marked as handed over. The rental is now active.",
  cancelled: "The booking was cancelled. Give back the deposit if you already took it.",
  settled: "Return settled. The booking is completed and the deposit is closed.",
};
const ERRORS: Record<string, string> = {
  clash: "Those dates were taken by another approved booking, so nothing was changed.",
  "not-allowed": "That is not possible now. The booking was already dealt with, or its dates do not allow it.",
  unknown: "That booking could not be found.",
};

// One group of bookings. The count next to the title says how many are in it.
// An empty group is left out, so the page only shows what is there.
function Group({ title, count, children }: {
  title: string;
  count: number;
  children: React.ReactNode;
}) {
  if (count === 0) return null;
  return (
    <Section title={title} badge={<Badge>{count}</Badge>}>
      <div className="stagger space-y-3">{children}</div>
    </Section>
  );
}

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const user = await requireUser();
  const [bookings, listings, summary, { ok, error }] = await Promise.all([
    listBookingsForOwner(user.id),
    listItemsByOwner(user.id),
    ownerSummary(user.id),
    searchParams,
  ]);

  const expired = bookings.filter((b) => isExpired(b.status, b.startDate));
  const pending = bookings.filter((b) => b.status === "pending" && !expired.includes(b));
  const approved = bookings.filter((b) => b.status === "approved");
  const overdue = bookings.filter((b) => isOverdue(b.status, b.endDate));
  const onTime = bookings.filter((b) => b.status === "active" && !overdue.includes(b));
  const past = bookings.filter((b) => ["completed", "rejected", "cancelled"].includes(b.status) || expired.includes(b));

  // Both ends count in countDays, so due yesterday gives 2: take one off for "1 day late".
  const lateLabel = (endDate: string) => {
    const days = countDays(endDate, todayISO()) - 1;
    return `${days} day${days === 1 ? "" : "s"} late`;
  };

  const cancel = (id: string) => (
    <ActionButton action={cancelBookingAction} fields={{ bookingId: id, back: "dashboard" }} variant="outline">Cancel</ActionButton>
  );

  return (
    <Page>
      <PageHeader
        title="Owner dashboard"
        action={<Link href="/items/new" className={buttonVariants({ variant: "outline" })}>List an item</Link>}
      />

      <FlashToast param="ok" tone="success" message={ok && MESSAGES[ok]} />
      <FlashToast param="error" tone="error" message={error && ERRORS[error]} />

      {/* DASH-2: totals from completed bookings only */}
      <dl className="grid grid-cols-3 divide-x divide-foreground/10 rounded-2xl bg-brand/8 py-5 text-sm">
        {[
          ["Rental income", formatRs(summary.totalIncome)],
          ["Completed rentals", summary.completedCount],
          ["Active listings", `${listings.filter((l) => l.isActive).length} of ${listings.length}`],
        ].map(([label, value]) => (
          <div key={label} className="flex min-w-0 flex-col justify-between gap-1 px-3 sm:px-6">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="text-lg font-bold tracking-tight break-words tabular-nums sm:text-2xl">{value}</dd>
          </div>
        ))}
      </dl>

      {/* Late returns first, then new requests: the only two things that wait for the owner. */}
      <Section title="Needs you now">
        {overdue.length + pending.length === 0 ? (
          <EmptyState compact>Nothing needs you right now.</EmptyState>
        ) : (
          <div className="stagger grid items-start gap-5 md:grid-cols-2">
            {overdue.map((booking) => (
              <BookingCard
                key={booking.id}
                booking={booking}
                tag={lateLabel(booking.endDate)}
                footer={<SettleForm bookingId={booking.id} depositAmount={booking.depositAmount ?? "0"} />}
              />
            ))}
            {pending.map((booking) => (
              <BookingCard
                key={booking.id}
                booking={booking}
                tag="New request"
                actions={
                  <>
                    <ActionButton action={rejectBookingAction} fields={{ bookingId: booking.id }} variant="outline">Reject</ActionButton>
                    <ActionButton action={approveBookingAction} fields={{ bookingId: booking.id }}>Approve</ActionButton>
                  </>
                }
              />
            ))}
          </div>
        )}
      </Section>

      <Group title="Approved, waiting for handover" count={approved.length}>
        {approved.map((booking) => (
          <BookingRow
            key={booking.id}
            booking={booking}
            counterpartyLabel={`Renter: ${booking.renterName}`}
            actions={
              <>
                {cancel(booking.id)}
                {booking.startDate <= todayISO() ? (
                  <ActionButton action={handOverAction} fields={{ bookingId: booking.id }}>Mark handed over</ActionButton>
                ) : (
                  <span className="self-center text-sm text-muted-foreground">Hand over from {formatDate(booking.startDate)}</span>
                )}
              </>
            }
          />
        ))}
      </Group>

      <Group title="Out on rent" count={onTime.length}>
        {onTime.map((booking) => (
          <BookingRow
            key={booking.id}
            booking={booking}
            counterpartyLabel={`Renter: ${booking.renterName}`}
            footer={<SettleForm bookingId={booking.id} depositAmount={booking.depositAmount ?? "0"} />}
          />
        ))}
      </Group>

      <Section title="My listings" badge={listings.length > 0 && <Badge>{listings.length}</Badge>}>
        {listings.length === 0 ? (
          <EmptyState compact>You have not listed anything yet.</EmptyState>
        ) : (
          <ul className="divide-y overflow-hidden rounded-lg border bg-card text-sm">
            {listings.map((item) => (
              <li key={item.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 px-4 py-3 transition-colors hover:bg-muted/60 sm:px-5">
                <Link href={`/items/${item.id}`} className="min-w-0 font-medium break-words hover:underline">{item.title}</Link>
                <span className="flex items-center gap-3 text-muted-foreground tabular-nums">
                  {item.pendingCount} pending · {item.bookingCount} booking{item.bookingCount === 1 ? "" : "s"}
                  <Badge tone={item.isActive ? "emerald" : "neutral"}>{item.isActive ? "Active" : "Deactivated"}</Badge>
                </span>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Group title="Past bookings" count={past.length}>
        {past.map((booking) => (
          <BookingRow key={booking.id} booking={booking} counterpartyLabel={`Renter: ${booking.renterName}`} />
        ))}
      </Group>
    </Page>
  );
}
