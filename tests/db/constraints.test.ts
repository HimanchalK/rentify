
// These tests prove the DATABASE enforces the rules, not just the app code.
// A test passes when PostgreSQL refuses a bad row (the error code is checked).
import { beforeEach, describe, expect, it } from "vitest";
import { query } from "@/db";
import { resetDb } from "../helpers/db";
import { createBooking, createCategory, createItem, createScenario, createUser } from "../helpers/factories";

// PostgreSQL error codes
const UNIQUE_VIOLATION = "23505";
const CHECK_VIOLATION = "23514";
const DELETE_BLOCKED_CODES = ["23503", "23001"];// also raised by ON DELETE RESTRICT
const EXCLUSION_VIOLATION = "23P01";

beforeEach(resetDb);

describe("users", () => {
  it("rejects a duplicate email, ignoring upper/lower case", async () => {
    await createUser({ email: "sita@test.local" });
    await expect(createUser({ email: "SITA@test.local" })).rejects.toMatchObject({
      code: UNIQUE_VIOLATION,
    });
  });
});

describe("items", () => {
  it("rejects a price per day of zero or less", async () => {
    const ownerId = await createUser();
    const categoryId = await createCategory();
    await expect(createItem(ownerId, categoryId, { pricePerDay: 0 })).rejects.toMatchObject({
      code: CHECK_VIOLATION,
    });
  });

  it("cannot be deleted while it has bookings (history is protected)", async () => {
    const { itemId, renterId } = await createScenario();
    await createBooking(itemId, renterId, "2030-01-01", "2030-01-03", "completed");
        const error = await query("DELETE FROM items WHERE id = $1", [itemId]).catch((e) => e);
    expect(DELETE_BLOCKED_CODES).toContain(error.code);
  });
});

describe("bookings: dates and double booking (BR-3, BR-6)", () => {
  it("rejects an end date before the start date", async () => {
    const { itemId, renterId } = await createScenario();
    await expect(
      createBooking(itemId, renterId, "2030-01-05", "2030-01-01")
    ).rejects.toMatchObject({ code: CHECK_VIOLATION });
  });

  it("rejects two overlapping approved bookings for the same item", async () => {
    const { itemId, renterId } = await createScenario();
    const otherRenter = await createUser();
    await createBooking(itemId, renterId, "2030-01-01", "2030-01-05", "approved");
    await expect(
      createBooking(itemId, otherRenter, "2030-01-05", "2030-01-08", "approved") // shares Jan 5
    ).rejects.toMatchObject({ code: EXCLUSION_VIOLATION });
  });

  it("allows overlapping PENDING requests (only approved/active ones block)", async () => {
    const { itemId, renterId } = await createScenario();
    const otherRenter = await createUser();
    await createBooking(itemId, renterId, "2030-01-01", "2030-01-05", "pending");
    await expect(
      createBooking(itemId, otherRenter, "2030-01-03", "2030-01-08", "pending")
    ).resolves.toBeDefined();
  });

  it("allows an approved booking that starts the day after another one ends", async () => {
    const { itemId, renterId } = await createScenario();
    const otherRenter = await createUser();
    await createBooking(itemId, renterId, "2030-01-01", "2030-01-05", "approved");
    await expect(
      createBooking(itemId, otherRenter, "2030-01-06", "2030-01-08", "approved")
    ).resolves.toBeDefined();
  });

  it("allows the same dates on different items", async () => {
    const { itemId, renterId, ownerId, categoryId } = await createScenario();
    const otherItem = await createItem(ownerId, categoryId);
    await createBooking(itemId, renterId, "2030-01-01", "2030-01-05", "approved");
    await expect(
      createBooking(otherItem, renterId, "2030-01-01", "2030-01-05", "approved")
    ).resolves.toBeDefined();
  });

  it("rejects approving a pending booking that now overlaps an approved one", async () => {
    const { itemId, renterId } = await createScenario();
    const otherRenter = await createUser();
    await createBooking(itemId, renterId, "2030-01-01", "2030-01-05", "approved");
    const pendingId = await createBooking(itemId, otherRenter, "2030-01-04", "2030-01-08", "pending");
    await expect(
      query("UPDATE bookings SET status = 'approved' WHERE id = $1", [pendingId])
    ).rejects.toMatchObject({ code: EXCLUSION_VIOLATION });
  });
});

describe("deposits (BR-10, BR-12)", () => {
  async function bookingWithDeposit(amount = 500) {
    const { itemId, renterId } = await createScenario();
    const bookingId = await createBooking(itemId, renterId, "2030-01-01", "2030-01-03", "approved");
    await query("INSERT INTO deposits (booking_id, amount) VALUES ($1, $2)", [bookingId, amount]);
    return bookingId;
  }

  it("allows only one deposit per booking", async () => {
    const bookingId = await bookingWithDeposit();
    await expect(
      query("INSERT INTO deposits (booking_id, amount) VALUES ($1, 500)", [bookingId])
    ).rejects.toMatchObject({ code: UNIQUE_VIOLATION });
  });

  it("rejects status 'refunded' unless the full amount is refunded", async () => {
    const bookingId = await bookingWithDeposit(500);
    await expect(
      query(
        `UPDATE deposits SET status = 'refunded', refunded_amount = 200, settled_at = now()
         WHERE booking_id = $1`,
        [bookingId]
      )
    ).rejects.toMatchObject({ code: CHECK_VIOLATION });
  });

  it("rejects a partial refund without a reason", async () => {
    const bookingId = await bookingWithDeposit(500);
    await expect(
      query(
        `UPDATE deposits SET status = 'partially_refunded', refunded_amount = 200, settled_at = now()
         WHERE booking_id = $1`,
        [bookingId]
      )
    ).rejects.toMatchObject({ code: CHECK_VIOLATION });
  });

  it("accepts a partial refund that has a reason", async () => {
    const bookingId = await bookingWithDeposit(500);
    await expect(
      query(
        `UPDATE deposits
         SET status = 'partially_refunded', refunded_amount = 200, reason = $2, settled_at = now()
         WHERE booking_id = $1`,
        [bookingId, "Scratch on the body"]
      )
    ).resolves.toBeDefined();
  });
});

describe("reviews (BR-13)", () => {
  async function completedBooking() {
    const { ownerId, renterId, itemId } = await createScenario();
    const bookingId = await createBooking(itemId, renterId, "2030-01-01", "2030-01-03", "completed");
    return { ownerId, renterId, itemId, bookingId };
  }

  const insertReview = (bookingId: string, reviewer: string, reviewee: string, rating: number) =>
    query(
      `INSERT INTO reviews (booking_id, reviewer_id, reviewee_id, rating)
       VALUES ($1, $2, $3, $4)`,
      [bookingId, reviewer, reviewee, rating]
    );

  it("rejects a rating outside 1 to 5", async () => {
    const { ownerId, renterId, bookingId } = await completedBooking();
    await expect(insertReview(bookingId, renterId, ownerId, 6)).rejects.toMatchObject({
      code: CHECK_VIOLATION,
    });
  });

  it("allows one review per person per booking, but both sides can review", async () => {
    const { ownerId, renterId, bookingId } = await completedBooking();
    await insertReview(bookingId, renterId, ownerId, 5);
    await expect(insertReview(bookingId, ownerId, renterId, 4)).resolves.toBeDefined();
    await expect(insertReview(bookingId, renterId, ownerId, 3)).rejects.toMatchObject({
      code: UNIQUE_VIOLATION,
    });
  });

  it("rejects reviewing yourself", async () => {
    const { renterId, bookingId } = await completedBooking();
    await expect(insertReview(bookingId, renterId, renterId, 5)).rejects.toMatchObject({
      code: CHECK_VIOLATION,
    });
  });

  it("item_ratings counts only the ratings given to the owner", async () => {
    const { ownerId, renterId, itemId, bookingId } = await completedBooking();
    await insertReview(bookingId, renterId, ownerId, 5); // renter rates owner/item
    await insertReview(bookingId, ownerId, renterId, 1); // owner rates renter: must not count
    const rows = await query<{ average_rating: string; review_count: string }>(
      "SELECT average_rating, review_count FROM item_ratings WHERE item_id = $1",
      [itemId]
    );
    expect(Number(rows[0].average_rating)).toBe(5);
    expect(Number(rows[0].review_count)).toBe(1);
  });
});

describe("verification requests (VER-1)", () => {
  const submit = (userId: string, status = "pending") =>
    query(
      `INSERT INTO verification_requests (user_id, document_type, document_path, status)
       VALUES ($1, 'passport', '/doc.jpg', $2)`,
      [userId, status]
    );

  it("allows only one pending request per user", async () => {
    const userId = await createUser({ verified: false });
    await submit(userId);
    await expect(submit(userId)).rejects.toMatchObject({ code: UNIQUE_VIOLATION });
  });

  it("lets a user submit again after a rejection", async () => {
    const userId = await createUser({ verified: false });
    await submit(userId, "rejected");
    await expect(submit(userId)).resolves.toBeDefined();
  });
});