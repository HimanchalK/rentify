import { BookingRow } from "@/components/bookings/booking-row";
import { SettleForm } from "@/components/bookings/settle-form";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { listBookingsForOwner, ownerSummary } from "@/db/queries/bookings";
import { listItemsByOwner } from "@/db/queries/items";
import { requireUser } from "@/lib/auth/guards";
import { isOverdue } from "@/lib/dates";
import { cancelBookingAction } from "../bookings/actions";
import { approveBookingAction, handOverAction, rejectBookingAction } from "./actions";
import { EmptyState } from "@/components/layout/empty-state";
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

function Section({ title, empty, children }: { title: string; empty: string; children: React.ReactNode[] }) {
  return (
    <section className="space-y-3">
      <h2 className="font-heading text-section font-semibold tracking-tight">{title}</h2>
      {children.length === 0 ? <EmptyState compact>{empty}</EmptyState> : children}
    </section>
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
      <Button type="submit" variant="outline" size="sm">Cancel</Button>
    </form>
  );

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-8 px-4 py-8">
      <div>
        <h1 className="font-heading text-title font-semibold tracking-tight">Owner dashboard</h1>
        <p className="text-sm text-muted-foreground">
          {pending.length} request{pending.length === 1 ? "" : "s"} waiting ·{" "}
          {active.length} out on rent
          {overdueCount > 0 && ` · ${overdueCount} overdue`}
        </p>
      </div>

      {ok && MESSAGES[ok] && <p className="rounded-lg border bg-muted p-3 text-sm">{MESSAGES[ok]}</p>}
      {error && ERRORS[error] && (
        <p role="alert" className="rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm">
          {ERRORS[error]}
        </p>
      )}

      {/* DASH-2: totals from completed bookings only */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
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

      <Section title="Requests waiting for you" empty="No requests are waiting.">
        {pending.map((booking) => (
          <BookingRow
            key={booking.id}
            booking={booking}
            counterpartyLabel={`Renter: ${booking.renterName}`}
            actions={
              <>
                <form action={approveBookingAction}>
                  <input type="hidden" name="bookingId" value={booking.id} />
                  <Button type="submit" size="sm">Approve</Button>
                </form>
                <form action={rejectBookingAction}>
                  <input type="hidden" name="bookingId" value={booking.id} />
                  <Button type="submit" variant="outline" size="sm">Reject</Button>
                </form>
              </>
            }
          />
        ))}
      </Section>

      <Section title="Approved, waiting for handover" empty="Nothing is waiting to be handed over.">
        {approved.map((booking) => (
          <BookingRow
            key={booking.id}
            booking={booking}
            counterpartyLabel={`Renter: ${booking.renterName}`}
            actions={
              <>
                <form action={handOverAction}>
                  <input type="hidden" name="bookingId" value={booking.id} />
                  <Button type="submit" size="sm">Mark handed over</Button>
                </form>
                {cancel(booking.id)}
              </>
            }
          />
        ))}
      </Section>

      <Section title="Out on rent" empty="Nothing is out on rent.">
        {active.map((booking) => (
          <BookingRow
            key={booking.id}
            booking={booking}
            counterpartyLabel={`Renter: ${booking.renterName}`}
            actions={<SettleForm bookingId={booking.id} depositAmount={booking.depositAmount ?? "0"} />}
          />
        ))}
      </Section>

      <Section title="My listings" empty="You have not listed anything yet.">
        {listings.map((item) => (
          <div key={item.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-lg border px-4 py-3 text-sm">
            <Link href={`/items/${item.id}`} className="min-w-0 font-medium break-words hover:underline">{item.title}</Link>
            <span className="text-muted-foreground">
              {item.isActive ? "Active" : "Inactive"} · {item.pendingCount} pending · {item.bookingCount} booking{item.bookingCount === 1 ? "" : "s"}
            </span>
          </div>
        ))}
      </Section>

      <Section title="Past bookings" empty="Nothing here yet.">
        {past.map((booking) => (
          <BookingRow key={booking.id} booking={booking} counterpartyLabel={`Renter: ${booking.renterName}`} />
        ))}
      </Section>
    </main>
  );
}
