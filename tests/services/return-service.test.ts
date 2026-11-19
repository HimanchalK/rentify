import { beforeEach, describe, expect, it } from "vitest";
import { query } from "@/db";
import { createBooking as requestBooking, findBookingById } from "@/db/queries/bookings";
import { findDepositByBooking } from "@/db/queries/deposits";
import { createItem } from "@/db/queries/items";
import { approveBooking, handOverBooking } from "@/services/booking-service";
import { settleReturn } from "@/services/return-service";
import { resetDb } from "../helpers/db";
import { createCategory, createUser } from "../helpers/factories";

beforeEach(resetDb);

// The app's createBooking returns null when BR-2 refuses; these tests always book someone else's item.
const createBooking = async (input: Parameters<typeof requestBooking>[0]) => (await requestBooking(input))!;

// An item with the given deposit, and a booking for it that is already out on rent.
async function activeRental(deposit = 2000) {
  const ownerId = await createUser();
  const renterId = await createUser();
  const otherId = await createUser();
  const categoryId = await createCategory("Tools");
  const { id: itemId } = await createItem(ownerId, {
    title: "Bosch Drill", description: "", categoryId,
    pricePerDay: 300, securityDeposit: deposit, condition: "good", city: "Kathmandu",
  });
  const { id: bookingId } = await createBooking({
    itemId, renterId, startDate: "2030-01-01", endDate: "2030-01-03", totalPrice: 900,
  });
  await approveBooking(bookingId, ownerId);
  await handOverBooking(bookingId, ownerId);
  return { ownerId, renterId, otherId, bookingId };
}

const settle = (bookingId: string, ownerId: string, refundAmount: string, reason = "") =>
  settleReturn({ bookingId, ownerId, returnNote: "Returned with all parts.", refundAmount, reason });

const settledAt = async (bookingId: string) =>
  (await query<{ settledAt: Date | null }>(
    `SELECT settled_at AS "settledAt" FROM deposits WHERE booking_id = $1`, [bookingId]
  ))[0]?.settledAt;

// "Nothing changed": still out on rent, deposit still held.
async function expectUnchanged(bookingId: string) {
  const booking = await findBookingById(bookingId);
  expect(booking?.status).toBe("active");
  expect(booking?.returnedAt).toBeNull();
  expect(booking?.returnNote).toBeNull();
  const deposit = await findDepositByBooking(bookingId);
  expect(deposit?.status).toBe("held");
  expect(Number(deposit?.refundedAmount)).toBe(0);
  expect(await settledAt(bookingId)).toBeNull();
}

describe("settling a return (RET-1, one transaction)", () => {
  it("full refund: booking completed, deposit refunded in full", async () => {
    const { ownerId, bookingId } = await activeRental();
    expect(await settle(bookingId, ownerId, "2000")).toBe("done");

    const booking = await findBookingById(bookingId);
    expect(booking?.status).toBe("completed");
    expect(booking?.returnedAt).not.toBeNull();
    expect(booking?.returnNote).toBe("Returned with all parts.");

    const deposit = await findDepositByBooking(bookingId);
    expect(deposit?.status).toBe("refunded");
    expect(Number(deposit?.refundedAmount)).toBe(2000);
    expect(await settledAt(bookingId)).not.toBeNull();
  });

  it("zero refund with a reason: deposit forfeited", async () => {
    const { ownerId, bookingId } = await activeRental();
    expect(await settle(bookingId, ownerId, "0", "Drill came back broken.")).toBe("done");

    const deposit = await findDepositByBooking(bookingId);
    expect(deposit?.status).toBe("forfeited");
    expect(Number(deposit?.refundedAmount)).toBe(0);
    expect(deposit?.reason).toBe("Drill came back broken.");
  });

  it("partial refund with a reason: deposit partially refunded", async () => {
    const { ownerId, bookingId } = await activeRental();
    expect(await settle(bookingId, ownerId, "500.50", "One battery missing.")).toBe("done");

    const deposit = await findDepositByBooking(bookingId);
    expect(deposit?.status).toBe("partially_refunded");
    expect(Number(deposit?.refundedAmount)).toBe(500.5);
    expect(deposit?.reason).toBe("One battery missing.");
  });

  it("an item with no deposit: refunding 0 counts as a full refund, no reason needed", async () => {
    const { ownerId, bookingId } = await activeRental(0);
    expect(await settle(bookingId, ownerId, "0")).toBe("done");
    expect((await findDepositByBooking(bookingId))?.status).toBe("refunded");
  });
});

describe("rollback: a failure on the deposit changes nothing (BR-12)", () => {
  it("refund larger than the deposit", async () => {
    const { ownerId, bookingId } = await activeRental();
    expect(await settle(bookingId, ownerId, "2500", "Too much")).toBe("invalid-refund");
    await expectUnchanged(bookingId);
  });

  it("partial refund without a reason", async () => {
    const { ownerId, bookingId } = await activeRental();
    expect(await settle(bookingId, ownerId, "500", "   ")).toBe("invalid-refund");
    await expectUnchanged(bookingId);
  });
});

describe("who and when", () => {
  it("only the item's owner can settle", async () => {
    const { renterId, otherId, bookingId } = await activeRental();
    expect(await settle(bookingId, otherId, "2000")).toBe("not-allowed");
    expect(await settle(bookingId, renterId, "2000")).toBe("not-allowed");
    await expectUnchanged(bookingId);
  });

  it("only an active booking can be settled, and only once", async () => {
    const ownerId = await createUser();
    const renterId = await createUser();
    const categoryId = await createCategory("Camping");
    const { id: itemId } = await createItem(ownerId, {
      title: "Tent", description: "", categoryId,
      pricePerDay: 500, securityDeposit: 1000, condition: "good", city: "Pokhara",
    });
    const { id: approvedOnly } = await createBooking({
      itemId, renterId, startDate: "2030-05-01", endDate: "2030-05-02", totalPrice: 1000,
    });
    await approveBooking(approvedOnly, ownerId);
    expect(await settle(approvedOnly, ownerId, "1000")).toBe("not-allowed"); // not handed over yet

    const { ownerId: owner2, bookingId } = await activeRental();
    expect(await settle(bookingId, owner2, "2000")).toBe("done");
    expect(await settle(bookingId, owner2, "0", "changed my mind")).toBe("not-allowed");
    expect((await findDepositByBooking(bookingId))?.status).toBe("refunded");
  });
});
