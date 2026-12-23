// Small helpers that insert sample rows for tests. Raw SQL, parameterized,
// same rules as the app code. Each helper returns the new row's id.
import { query } from "@/db";

let counter = 0;
const next = () => ++counter;

type Row = { id: string };

export async function createUser(
  opts: { email?: string; role?: "user" | "admin"; verified?: boolean } = {}
) {
  const n = next();
  const rows = await query<Row>(
    `INSERT INTO users (full_name, email, password_hash, role, is_verified)
     VALUES ($1, $2, 'test-hash', $3, $4)
     RETURNING id`,
    [`User ${n}`, opts.email ?? `user${n}@test.local`, opts.role ?? "user", opts.verified ?? true]
  );
  return rows[0].id;
}

export async function createCategory(name?: string) {
  const rows = await query<Row>(
    `INSERT INTO categories (name) VALUES ($1) RETURNING id`,
    [name ?? `Category ${next()}`]
  );
  return rows[0].id;
}

export async function createItem(
  ownerId: string,
  categoryId: string,
  opts: { pricePerDay?: number; securityDeposit?: number } = {}
) {
  const rows = await query<Row>(
    `INSERT INTO items (owner_id, category_id, title, price_per_day, security_deposit, condition, city)
     VALUES ($1, $2, $3, $4, $5, 'good', 'Kathmandu')
     RETURNING id`,
    [ownerId, categoryId, `Item ${next()}`, opts.pricePerDay ?? 100, opts.securityDeposit ?? 500]
  );
  return rows[0].id;
}

export async function createBooking(
  itemId: string,
  renterId: string,
  startDate: string, // "YYYY-MM-DD"
  endDate: string,
  status: "pending" | "approved" | "rejected" | "cancelled" | "active" | "completed" = "pending"
) {
  const rows = await query<Row>(
    `INSERT INTO bookings (item_id, renter_id, start_date, end_date, total_price, security_deposit, status)
     VALUES ($1, $2, $3, $4, 100, 500, $5)
     RETURNING id`,
    [itemId, renterId, startDate, endDate, status]
  );
  return rows[0].id;
}

// A user, a category, an item owned by that user, and a second user who can rent it
export async function createScenario() {
  const ownerId = await createUser();
  const renterId = await createUser();
  const categoryId = await createCategory();
  const itemId = await createItem(ownerId, categoryId);
  return { ownerId, renterId, categoryId, itemId };
}

// Reading rows back, to check what a service really stored.
export async function findBookingById(id: string) {
  const rows = await query<{
    status: string; decidedAt: Date | null; handedOverAt: Date | null; returnedAt: Date | null; returnNote: string | null;
  }>(
    `SELECT status, decided_at AS "decidedAt", handed_over_at AS "handedOverAt",
            returned_at AS "returnedAt", return_note AS "returnNote"
     FROM bookings WHERE id = $1`,
    [id]
  );
  return rows[0] ?? null;
}

export async function findDepositByBooking(bookingId: string) {
  const rows = await query<{ amount: string; status: string; refundedAmount: string; reason: string | null }>(
    `SELECT amount, status, refunded_amount AS "refundedAmount", reason
     FROM deposits WHERE booking_id = $1`,
    [bookingId]
  );
  return rows[0] ?? null;
}
