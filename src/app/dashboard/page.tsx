import { BookingRow } from "@/components/bookings/booking-row";
import { SettleForm } from "@/components/bookings/settle-form";
import { buttonVariants } from "@/components/ui/button";
import { SubmitButton } from "@/components/ui/submit-button";
import Link from "next/link";
import { FlashToast } from "@/components/ui/flash-toast";
import { Badge, CountBadge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { listBookingsForOwner, ownerSummary } from "@/db/queries/bookings";
import { listItemsByOwner } from "@/db/queries/items";
import { requireUser } from "@/lib/auth/guards";
import { isOverdue } from "@/lib/dates";
import { cancelBookingAction } from "../bookings/actions";
import { approveBookingAction, handOverAction, rejectBookingAction } from "./actions";
import { EmptyState } from "@/components/layout/empty-state";
import { Page, PageHeader, Section } from "@/components/layout/page";
import { formatRs } from "@/lib/money";

export const metadata = { title: "Owner dashboard | Rentify" };

const MESSAGES: Record<string, string> = {
  approved: "Booking approved. The deposit is now held.",
  rejected: "Request rejected.",
  "handed-over": "Marked as handed over. The rental is now active.",
  cancelled: "The booking was cancelled and the deposit refunded.",
  settled: "Return settled. The booking is completed and the deposit is closed.",
};
const ERRORS: Record<string, string> = {
  clash: "Those dates were taken by another approved booking, so nothing was changed.",
  "not-allowed": "That request has already been dealt with.",
  unknown: "That booking could not be found.",
};

// One group of bookings. The count next to the title says how many are in it.
function Group({ title, count, urgent = false, empty, children }: {
  title: string;
  count: number;
  urgent?: boolean; // something the owner has to act on: a red count instead of a grey one
  empty: string;
  children: React.ReactNode;
}) {
  return (
    <Section title={title} badge={count === 0 ? null : urgent ? <CountBadge count={count} label="waiting" /> : <Badge>{count}</Badge>}>
      {count === 0 ? <EmptyState compact>{empty}</EmptyState> : <div className="stagger space-y-3">{children}</div>}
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

  const pending = bookings.filter((b) => b.status === "pending");
  const approved = bookings.filter((b) => b.status === "approved");
  const active = bookings.filter((b) => b.status === "active");
  const past = bookings.filter((b) => ["completed", "rejected", "cancelled"].includes(b.status));
  const overdueCount = active.filter((b) => isOverdue(b.status, b.endDate)).length;

  const cancel = (id: string) => (
    <form action={cancelBookingAction}>
      <input type="hidden" name="bookingId" value={id} />
      <input type="hidden" name="back" value="dashboard" />
      <SubmitButton variant="outline">Cancel</SubmitButton>
    </form>
  );

  return (
    <Page>
      <PageHeader
        title="Owner dashboard"
        description={
          <>
            {pending.length} request{pending.length === 1 ? "" : "s"} waiting ·{" "}
            {active.length} out on rent
            {overdueCount > 0 && ` · ${overdueCount} overdue`}
          </>
        }
        action={<Link href="/items/new" className={buttonVariants()}>List an item</Link>}
      />

      <FlashToast param="ok" tone="success" message={ok && MESSAGES[ok]} />
      <FlashToast param="error" tone="error" message={error && ERRORS[error]} />

      {/* DASH-2: totals from completed bookings only */}
      <div className="stagger grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Card className="py-0"><CardContent className="space-y-1 p-5">
          <p className="text-sm text-muted-foreground">Completed rentals</p>
          <p className="text-xl font-semibold tabular-nums sm:text-2xl">{summary.completedCount}</p>
        </CardContent></Card>
        <Card className="py-0"><CardContent className="space-y-1 p-5">
          <p className="text-sm text-muted-foreground">Rental income</p>
          <p className="text-xl font-semibold tabular-nums break-words sm:text-2xl">{formatRs(summary.totalIncome)}</p>
        </CardContent></Card>
        <Card className="col-span-2 py-0 sm:col-span-1"><CardContent className="space-y-1 p-5">
          <p className="text-sm text-muted-foreground">Listings active</p>
          <p className="text-xl font-semibold tabular-nums sm:text-2xl">{listings.filter((l) => l.isActive).length} / {listings.length}</p>
        </CardContent></Card>
      </div>

      <Group title="Requests waiting for you" count={pending.length} urgent empty="No requests are waiting.">
        {pending.map((booking) => (
          <BookingRow
            key={booking.id}
            booking={booking}
            counterpartyLabel={`Renter: ${booking.renterName}`}
            actions={
              <>
                <form action={rejectBookingAction}>
                  <input type="hidden" name="bookingId" value={booking.id} />
                  <SubmitButton variant="outline">Reject</SubmitButton>
                </form>
                <form action={approveBookingAction}>
                  <input type="hidden" name="bookingId" value={booking.id} />
                  <SubmitButton>Approve</SubmitButton>
                </form>
              </>
            }
          />
        ))}
      </Group>

      <Group title="Approved, waiting for handover" count={approved.length} empty="Nothing is waiting to be handed over.">
        {approved.map((booking) => (
          <BookingRow
            key={booking.id}
            booking={booking}
            counterpartyLabel={`Renter: ${booking.renterName}`}
            actions={
              <>
                {cancel(booking.id)}
                <form action={handOverAction}>
                  <input type="hidden" name="bookingId" value={booking.id} />
                  <SubmitButton>Mark handed over</SubmitButton>
                </form>
              </>
            }
          />
        ))}
      </Group>

      <Group title="Out on rent" count={active.length} empty="Nothing is out on rent.">
        {active.map((booking) => (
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
                  <Badge tone={item.isActive ? "emerald" : "neutral"}>{item.isActive ? "Active" : "Inactive"}</Badge>
                </span>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Group title="Past bookings" count={past.length} empty="Nothing here yet.">
        {past.map((booking) => (
          <BookingRow key={booking.id} booking={booking} counterpartyLabel={`Renter: ${booking.renterName}`} />
        ))}
      </Group>
    </Page>
  );
}
