import { BookingRow } from "@/components/bookings/booking-row";
import { Button } from "@/components/ui/button";
import { listBookingsForRenter } from "@/db/queries/bookings";
import { requireUser } from "@/lib/auth/guards";
import { cancelBookingAction } from "./actions";
import { EmptyState } from "@/components/layout/empty-state";

export const metadata = { title: "My bookings | Rentify" };

const MESSAGES: Record<string, string> = {
  requested: "Your request was sent. The owner will approve or reject it.",
  cancelled: "The booking was cancelled.",
};
const ERRORS: Record<string, string> = {
  "not-allowed": "That booking can no longer be cancelled.",
  unknown: "That booking could not be found.",
};

export default async function MyBookingsPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const user = await requireUser();
  const [bookings, { ok, error }] = await Promise.all([listBookingsForRenter(user.id), searchParams]);

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-4 px-4 py-8">
      <h1 className="font-heading text-title font-semibold tracking-tight">My bookings</h1>

      {ok && MESSAGES[ok] && (
        <p className="rounded-lg border bg-muted p-3 text-sm">{MESSAGES[ok]}</p>
      )}
      {error && ERRORS[error] && (
        <p role="alert" className="rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm">
          {ERRORS[error]}
        </p>
      )}

      {bookings.length === 0 ? (
        <EmptyState title="No bookings yet" action={{ href: "/items", label: "Browse items" }}>
          You have not booked anything yet. Browse items to make your first request.
        </EmptyState>
      ) : (
        bookings.map((booking) => (
          <BookingRow
            key={booking.id}
            booking={booking}
            counterpartyLabel={`Owner: ${booking.ownerName}`}
            actions={
              // BR-9: a renter may cancel only while it is pending or approved.
              ["pending", "approved"].includes(booking.status) ? (
                <form action={cancelBookingAction}>
                  <input type="hidden" name="bookingId" value={booking.id} />
                  <Button type="submit" variant="outline" size="sm">Cancel</Button>
                </form>
              ) : null
            }
          />
        ))
      )}
    </main>
  );
}
