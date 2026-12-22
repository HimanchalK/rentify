import { BookingRow } from "@/components/bookings/booking-row";
import { FlashToast } from "@/components/ui/flash-toast";
import { SubmitButton } from "@/components/ui/submit-button";
import { listBookingsForRenter } from "@/db/queries/bookings";
import { requireUser } from "@/lib/auth/guards";
import { cancelBookingAction } from "./actions";
import { EmptyState } from "@/components/layout/empty-state";
import { Page, PageHeader } from "@/components/layout/page";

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
    <Page>
      <PageHeader title="My bookings" description="Items you asked to rent, newest first." />

      <FlashToast param="ok" tone="success" message={ok && MESSAGES[ok]} />
      <FlashToast param="error" tone="error" message={error && ERRORS[error]} />

      {bookings.length === 0 ? (
        <EmptyState title="No bookings yet" action={{ href: "/items", label: "Browse items" }}>
          You have not booked anything yet. Browse items to make your first request.
        </EmptyState>
      ) : (
        <div className="stagger space-y-3">
          {bookings.map((booking) => (
            <BookingRow
              key={booking.id}
              booking={booking}
              counterpartyLabel={`Owner: ${booking.ownerName}`}
              actions={
                // BR-9: a renter may cancel only while it is pending or approved.
                ["pending", "approved"].includes(booking.status) ? (
                  <form action={cancelBookingAction}>
                    <input type="hidden" name="bookingId" value={booking.id} />
                    <SubmitButton variant="outline">Cancel</SubmitButton>
                  </form>
                ) : null
              }
            />
          ))}
        </div>
      )}
    </Page>
  );
}
