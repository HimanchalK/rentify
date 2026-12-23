import { beforeEach, describe, expect, it } from "vitest";
import { query } from "@/db";
import { countBookingsByStatus, getAdminCounts, listOverdueRentals } from "@/db/queries/admin";
import { createBooking as requestBooking, ownerSummary } from "@/db/queries/bookings";
import { createItem } from "@/db/queries/items";
import { createReview, findReviewByReviewer, listReviewsForItem, userRating } from "@/db/queries/reviews";
import { approveBooking, handOverBooking } from "@/services/booking-service";
import { daysFromToday, todayISO } from "@/lib/dates";
import { settleReturn } from "@/services/return-service";
import { resetDb } from "../helpers/db";
import { createCategory, createUser } from "../helpers/factories";

beforeEach(resetDb);

// The app's createBooking returns null when BR-2 refuses; these tests always book someone else's item.
const createBooking = async (input: Parameters<typeof requestBooking>[0]) => (await requestBooking(input))!;

async function world() {
  const ownerId = await createUser();
  const renterId = await createUser();
  const otherId = await createUser();
  const categoryId = await createCategory("Tools");
  const { id: itemId } = await createItem(ownerId, {
    title: "Bosch Drill", description: "", categoryId,
    pricePerDay: 300, securityDeposit: 2000, condition: "good", city: "Kathmandu",
  });
  return { ownerId, renterId, otherId, itemId };
}

// Takes a booking through the whole flow: request, approve, hand over, settle.
async function completedBooking(itemId: string, ownerId: string, renterId: string, start: string, end: string) {
  const { id } = await createBooking({ itemId, renterId, startDate: start, endDate: end, totalPrice: 900 });
  await approveBooking(id, ownerId);
  await handOverBooking(id, ownerId);
  await settleReturn({ bookingId: id, ownerId, returnNote: "Fine.", refundAmount: "2000", reason: "" });
  return id;
}

const review = (bookingId: string, reviewerId: string, rating: number, comment = "") =>
  createReview({ bookingId, reviewerId, rating, comment });

describe("leaving a review (BR-13)", () => {
  it("the renter reviews the owner, and the owner reviews the renter", async () => {
    const { ownerId, renterId, itemId } = await world();
    const bookingId = await completedBooking(itemId, ownerId, renterId, todayISO(), todayISO());

    expect(await review(bookingId, renterId, 5, "Great drill")).not.toBeNull();
    expect(await review(bookingId, ownerId, 4)).not.toBeNull();

    expect((await findReviewByReviewer(bookingId, renterId))?.revieweeId).toBe(ownerId);
    expect((await findReviewByReviewer(bookingId, ownerId))?.revieweeId).toBe(renterId);
  });

  it("is refused for a booking that is not completed yet", async () => {
    const { ownerId, renterId, itemId } = await world();
    const { id } = await createBooking({ itemId, renterId, startDate: todayISO(), endDate: todayISO(), totalPrice: 600 });
    await approveBooking(id, ownerId);
    await handOverBooking(id, ownerId); // active, not completed

    expect(await review(id, renterId, 5)).toBeNull();
    expect(await findReviewByReviewer(id, renterId)).toBeNull();
  });

  it("is refused for someone who was not part of the booking", async () => {
    const { ownerId, renterId, otherId, itemId } = await world();
    const bookingId = await completedBooking(itemId, ownerId, renterId, todayISO(), todayISO());
    expect(await review(bookingId, otherId, 1)).toBeNull();
  });

  it("allows only one review per person per booking", async () => {
    const { ownerId, renterId, itemId } = await world();
    const bookingId = await completedBooking(itemId, ownerId, renterId, todayISO(), todayISO());
    await review(bookingId, renterId, 5);
    await expect(review(bookingId, renterId, 1)).rejects.toMatchObject({ code: "23505" });
  });
});

describe("ratings (BR-14)", () => {
  it("lists an item's reviews: only those renters gave the owner, newest first", async () => {
    const { ownerId, renterId, otherId, itemId } = await world();
    const first = await completedBooking(itemId, ownerId, renterId, todayISO(), todayISO());
    const second = await completedBooking(itemId, ownerId, otherId, todayISO(), todayISO());
    await review(first, renterId, 4, "Good");
    await review(first, ownerId, 2, "Returned late"); // about the renter, not the item
    await review(second, otherId, 2, "Battery weak");

    const reviews = await listReviewsForItem(itemId);
    expect(reviews.map((r) => r.comment)).toEqual(["Battery weak", "Good"]);
    expect(reviews[0].reviewerName).toBeTruthy();
  });

  it("averages every rating a user received, across all their items", async () => {
    const { ownerId, renterId, otherId, itemId } = await world();
    const first = await completedBooking(itemId, ownerId, renterId, todayISO(), todayISO());
    const second = await completedBooking(itemId, ownerId, otherId, todayISO(), todayISO());
    await review(first, renterId, 5);
    await review(second, otherId, 2);
    await review(first, ownerId, 1); // the renter's rating, not the owner's

    expect(await userRating(ownerId)).toEqual({ average: "3.50", count: 2 });
    expect(await userRating(renterId)).toEqual({ average: "1.00", count: 1 });
  });

  it("has no average for someone with no reviews", async () => {
    const { otherId } = await world();
    expect(await userRating(otherId)).toEqual({ average: null, count: 0 });
  });
});

describe("dashboard and admin numbers (DASH-2, ADM-1)", () => {
  it("counts only the owner's completed rentals and their income", async () => {
    const { ownerId, renterId, otherId, itemId } = await world();
    await completedBooking(itemId, ownerId, renterId, todayISO(), todayISO()); // 900
    await completedBooking(itemId, ownerId, otherId, todayISO(), todayISO()); // 900
    await createBooking({ itemId, renterId, startDate: "2030-03-01", endDate: "2030-03-02", totalPrice: 600 }); // pending

    expect(await ownerSummary(ownerId)).toEqual({ completedCount: 2, totalIncome: "1800.00" });
    expect(await ownerSummary(renterId)).toEqual({ completedCount: 0, totalIncome: "0" });
  });

  it("counts users, items, bookings by status and pending verifications", async () => {
    const { ownerId, renterId, itemId } = await world();
    await completedBooking(itemId, ownerId, renterId, todayISO(), todayISO());
    await createBooking({ itemId, renterId, startDate: "2030-03-01", endDate: "2030-03-02", totalPrice: 600 });

    expect(await getAdminCounts()).toEqual({ users: 3, items: 1, pendingVerifications: 0 });
    expect(await countBookingsByStatus()).toEqual({ completed: 1, pending: 1 });
  });

  it("lists active rentals whose end date has passed, oldest due first (ADM-2, BR-16)", async () => {
    const { ownerId, renterId, itemId } = await world();
    // Only a booking that starts today can be approved and handed over, so its dates are moved after that.
    const rent = async (start: string, end: string) => {
      const { id } = await createBooking({ itemId, renterId, startDate: todayISO(), endDate: todayISO(), totalPrice: 100 });
      await approveBooking(id, ownerId);
      await handOverBooking(id, ownerId);
      await query("UPDATE bookings SET start_date = $2, end_date = $3 WHERE id = $1", [id, start, end]);
      return id;
    };
    const late = await rent(daysFromToday(-10), daysFromToday(-5));
    const returnedLate = await rent(daysFromToday(-20), daysFromToday(-15));
    await settleReturn({ bookingId: returnedLate, ownerId, returnNote: "Back.", refundAmount: "2000", reason: "" });
    const veryLate = await rent(daysFromToday(-30), daysFromToday(-25));
    const lastDayToday = await rent(daysFromToday(-2), todayISO()); // due today: not late yet

    const overdue = await listOverdueRentals();
    expect(overdue.map((b) => b.id)).toEqual([veryLate, late]);
    expect(overdue[0].daysLate).toBe(25);
    expect(overdue.map((b) => b.id)).not.toContain(lastDayToday);
  });
});
