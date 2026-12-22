import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { Page, PageHeader, Section } from "@/components/layout/page";
import { CountBadge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { countBookingsByStatus, getAdminCounts, listOverdueRentals } from "@/db/queries/admin";
import { requireRole } from "@/lib/auth/guards";
import { formatDate } from "@/lib/dates";
import type { BookingStatus } from "@/types/models";
import { EmptyState } from "@/components/layout/empty-state";


const STATUSES: BookingStatus[] = ["pending", "approved", "active", "completed", "rejected", "cancelled"];

// ADM-1: a simple overview of the whole site, for admins only.
// No page-specific title on purpose: a non-admin's 404 response would still carry it
// and hint that the page exists. The root title "Rentify" is used instead.
export default async function AdminOverviewPage() {
  await requireRole("admin"); // anyone else gets a 404
  const [counts, byStatus, overdue] = await Promise.all([
    getAdminCounts(),
    countBookingsByStatus(),
    listOverdueRentals(),
  ]);

  const tiles: [string, number][] = [
    ["Users", counts.users],
    ["Items", counts.items],
    ["Pending verifications", counts.pendingVerifications],
  ];

  return (
    <Page>
      <PageHeader
        title="Admin overview"
        action={
          counts.pendingVerifications > 0 && (
            <Link href="/admin/verifications" className={buttonVariants()}>Review pending verifications</Link>
          )
        }
      />

      <div className="stagger grid gap-3 sm:grid-cols-3">
        {tiles.map(([label, value]) => (
          <Card key={label} className="py-0"><CardContent className="space-y-1 p-5">
            <p className="text-sm text-muted-foreground">{label}</p>
            <p className="text-2xl font-semibold tabular-nums">{value}</p>
          </CardContent></Card>
        ))}
      </div>
      <Section title="Bookings by status">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {STATUSES.map((status) => (
            <div key={status} className="flex justify-between rounded-lg border px-4 py-3 text-sm">
              <span className="capitalize">{status}</span>
              <span className="font-semibold tabular-nums">{byStatus[status] ?? 0}</span>
            </div>
          ))}
        </div>
      </Section>

      {/* ADM-2: active rentals past their end date (BR-16) */}
      <Section title="Overdue rentals" badge={<CountBadge count={overdue.length} label="overdue" />}>
        {overdue.length === 0 ? (
          <EmptyState compact>Nothing is overdue.</EmptyState>
        ) : (
          <ul className="divide-y rounded-lg border bg-card text-sm">
            {overdue.map((rental) => (
              <li key={rental.id} className="flex flex-wrap justify-between gap-2 px-4 py-3 sm:px-5">
                <span className="min-w-0 break-words">
                  <span className="font-medium">{rental.itemTitle}</span>{" "}
                  <span className="text-muted-foreground">
                    · owner {rental.ownerName} · renter {rental.renterName}
                  </span>
                </span>
                <span className="text-destructive">
                  due {formatDate(rental.endDate)} ({rental.daysLate} day{rental.daysLate === 1 ? "" : "s"} late)
                </span>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </Page>
  );
}
