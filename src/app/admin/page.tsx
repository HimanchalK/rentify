import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { countBookingsByStatus, getAdminCounts } from "@/db/queries/admin";
import { requireRole } from "@/lib/auth/guards";
import type { BookingStatus } from "@/types/models";

export const metadata = { title: "Admin overview | Rentify" };

const STATUSES: BookingStatus[] = ["pending", "approved", "active", "completed", "rejected", "cancelled"];

// ADM-1: a simple overview of the whole site, for admins only.
export default async function AdminOverviewPage() {
  await requireRole("admin"); // anyone else gets a 404
  const [counts, byStatus] = await Promise.all([getAdminCounts(), countBookingsByStatus()]);

  const tiles: [string, number][] = [
    ["Users", counts.users],
    ["Items", counts.items],
    ["Pending verifications", counts.pendingVerifications],
  ];

  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6 px-4 py-10">
      <h1 className="font-heading text-2xl font-bold">Admin overview</h1>

      <div className="grid gap-3 sm:grid-cols-3">
        {tiles.map(([label, value]) => (
          <Card key={label}><CardContent className="p-4">
            <p className="text-2xl font-semibold">{value}</p>
            <p className="text-sm text-muted-foreground">{label}</p>
          </CardContent></Card>
        ))}
      </div>
      {counts.pendingVerifications > 0 && (
        <Link href="/admin/verifications" className="text-sm underline underline-offset-4">
          Review pending verifications
        </Link>
      )}

      <section className="space-y-2">
        <h2 className="font-heading text-lg font-semibold">Bookings by status</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {STATUSES.map((status) => (
            <div key={status} className="flex justify-between rounded-lg border p-3 text-sm">
              <span className="capitalize">{status}</span>
              <span className="font-semibold">{byStatus[status] ?? 0}</span>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
