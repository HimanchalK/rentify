import { beforeEach, describe, expect, it } from "vitest";
import { query } from "@/db";
import { isDateClash } from "@/db/errors";
import { countPendingForOwner, createBooking, findBookingForParticipant, hasClashingBooking, listBookingsForOwner, listBookingsForRenter } from "@/db/queries/bookings";
import { createItem, listItemsByOwner, setItemActive } from "@/db/queries/items";
import { daysFromToday, todayISO } from "@/lib/dates";
import { approveBooking, cancelBooking, handOverBooking, rejectBooking } from "@/services/booking-service";
import { resetDb } from "../helpers/db";
import { createCategory, createUser, findBookingById, findDepositByBooking } from "../helpers/factories";

beforeEach(resetDb);

const DEPOSIT = 2000;

async function world() {
  const ownerId = await createUser();
  const renterId = await createUser();
  const otherId = await createUser();
  const categoryId = await createCategory("Tools");
  const { id: itemId } = await createItem(ownerId, {
    title: "Bosch Drill", description: "", categoryId,
    pricePerDay: 300, securityDeposit: DEPOSIT, condition: "good", city: "Kathmandu",
  });
  return { ownerId, renterId, otherId, itemId };
}

// createBooking returns null when BR-2 refuses; these helpers always book someone else's item.
const book = async (itemId: string, renterId: string, startDate: string, endDate: string) =>
  (await createBooking({ itemId, renterId, startDate, endDate, totalPrice: 900 }))!;

const statusOf = async (id: string) => (await findBookingById(id))?.status;

describe("requesting a booking (BR-2)", () => {
  it("creates a pending request for someone else's active item", async () => {
    const { renterId, itemId } = await world();
    const booking = await createBooking({ itemId, renterId, startDate: "2030-01-01", endDate: "2030-01-03", totalPrice: 900 });
    expect(await statusOf(booking!.id)).toBe("pending");
  });

  it("refuses a request for your own item", async () => {
    const { ownerId, itemId } = await world();
    expect(await createBooking({ itemId, renterId: ownerId, startDate: "2030-01-01", endDate: "2030-01-03", totalPrice: 900 })).toBeNull();
    expect(await listBookingsForOwner(ownerId)).toHaveLength(0);
  });

  it("refuses a second request for the same or overlapping dates, until the first is cancelled (BR-18)", async () => {
    const { renterId, otherId, itemId } = await world();
    const { id: first } = await book(itemId, renterId, "2030-01-01", "2030-01-05");

    await expect(book(itemId, renterId, "2030-01-01", "2030-01-05")).rejects.toSatisfy(isDateClash);
    await expect(book(itemId, renterId, "2030-01-05", "2030-01-08")).rejects.toSatisfy(isDateClash);
    expect(await book(itemId, renterId, "2030-01-06", "2030-01-08")).not.toBeNull(); // other dates
    expect(await book(itemId, otherId, "2030-01-01", "2030-01-05")).not.toBeNull(); // another renter

    await cancelBooking(first, renterId);
    expect(await book(itemId, renterId, "2030-01-01", "2030-01-05")).not.toBeNull();
  });

  it("refuses a request for a deactivated item", async () => {
    const { ownerId, renterId, itemId } = await world();
    await setItemActive(itemId, ownerId, false);
    expect(await createBooking({ itemId, renterId, startDate: "2030-01-01", endDate: "2030-01-03", totalPrice: 900 })).toBeNull();
  });
});

describe("approving a booking (the transaction)", () => {
  it("approves it and creates the deposit, holding the item's deposit amount (BR-5)", async () => {
    const { ownerId, renterId, itemId } = await world();
    const { id } = await book(itemId, renterId, "2030-01-01", "2030-01-03");

    expect(await approveBooking(id, ownerId)).toBe("approved");
    expect(await statusOf(id)).toBe("approved");

    const deposit = await findDepositByBooking(id);
    expect(Number(deposit?.amount)).toBe(DEPOSIT);
    expect(deposit?.status).toBe("held");
    expect((await findBookingById(id))?.decidedAt).not.toBeNull();
  });

  it("holds the deposit agreed at request time, even if the owner raises it later (BR-5)", async () => {
    const { ownerId, renterId, itemId } = await world();
    const { id } = await book(itemId, renterId, "2030-01-01", "2030-01-03");

    await query("UPDATE items SET security_deposit = 50000 WHERE id = $1", [itemId]);
    await approveBooking(id, ownerId);

    expect(Number((await findDepositByBooking(id))?.amount)).toBe(DEPOSIT);
  });

  it("auto-rejects overlapping pending requests, and leaves others alone (BR-7)", async () => {
    const { ownerId, renterId, otherId, itemId } = await world();
    const { id: approved } = await book(itemId, renterId, "2030-01-10", "2030-01-15");
    const { id: overlapping } = await book(itemId, otherId, "2030-01-14", "2030-01-20");
    const { id: separate } = await book(itemId, otherId, "2030-02-01", "2030-02-05");

    await approveBooking(approved, ownerId);

    expect(await statusOf(overlapping)).toBe("rejected");
    expect(await statusOf(separate)).toBe("pending");
  });

  it("refuses when the dates are already taken, changing nothing (BR-6)", async () => {
    const { ownerId, renterId, otherId, itemId } = await world();
    const { id: first } = await book(itemId, renterId, "2030-03-01", "2030-03-05");
    await approveBooking(first, ownerId);

    // This one overlaps but was created before the first was approved, so it is still pending
    const { id: clashing } = await query<{ id: string }>(
      `INSERT INTO bookings (item_id, renter_id, start_date, end_date, total_price, security_deposit, status)
       VALUES ($1, $2, '2030-03-04', '2030-03-08', 900, 2000, 'pending') RETURNING id`,
      [itemId, otherId]
    ).then((rows) => rows[0]);

    expect(await approveBooking(clashing, ownerId)).toBe("clash");
    expect(await statusOf(clashing)).toBe("pending"); // nothing changed
    expect(await findDepositByBooking(clashing)).toBeNull(); // no stray deposit
  });

  it("cannot be approved by someone who does not own the item", async () => {
    const { renterId, otherId, itemId } = await world();
    const { id } = await book(itemId, renterId, "2030-01-01", "2030-01-03");

    expect(await approveBooking(id, otherId)).toBe("not-pending");
    expect(await statusOf(id)).toBe("pending");
    expect(await findDepositByBooking(id)).toBeNull();
  });

  it("cannot be approved twice (no second deposit)", async () => {
    const { ownerId, renterId, itemId } = await world();
    const { id } = await book(itemId, renterId, "2030-01-01", "2030-01-03");

    expect(await approveBooking(id, ownerId)).toBe("approved");
    expect(await approveBooking(id, ownerId)).toBe("not-pending");
    expect(await query("SELECT 1 FROM deposits WHERE booking_id = $1", [id])).toHaveLength(1);
  });
});

describe("two approvals at the same moment", () => {
  // Without the lock on the item, each approval waits for the other's booking row and
  // PostgreSQL stops one of them with "deadlock detected". Three rounds, as it is about timing.
  it("lets one win and turns the other away, with no deadlock", async () => {
    for (let round = 0; round < 3; round++) {
      await resetDb();
      const { ownerId, renterId, otherId, itemId } = await world();
      const { id: a } = await book(itemId, renterId, "2030-01-01", "2030-01-05");
      const { id: b } = await book(itemId, otherId, "2030-01-03", "2030-01-08");

      const results = await Promise.all([approveBooking(a, ownerId), approveBooking(b, ownerId)]);
      expect(results.sort()).toEqual(["approved", "not-pending"]);
      expect([await statusOf(a), await statusOf(b)].sort()).toEqual(["approved", "rejected"]);
    }
  });
});

describe("requests whose start date has passed (BR-17)", () => {
  // The app refuses past dates when requesting, so the request is made old afterwards.
  async function expiredRequest() {
    const { ownerId, renterId, itemId } = await world();
    const { id } = await book(itemId, renterId, todayISO(), daysFromToday(2));
    await query("UPDATE bookings SET start_date = $2 WHERE id = $1", [id, daysFromToday(-1)]);
    return { id, ownerId };
  }

  it("cannot be approved, and get no deposit", async () => {
    const { id, ownerId } = await expiredRequest();
    expect(await approveBooking(id, ownerId)).toBe("not-pending");
    expect(await statusOf(id)).toBe("pending");
    expect(await findDepositByBooking(id)).toBeNull();
  });

  it("can still be approved on the start date itself", async () => {
    const { ownerId, renterId, itemId } = await world();
    const { id } = await book(itemId, renterId, todayISO(), todayISO());
    expect(await approveBooking(id, ownerId)).toBe("approved");
  });

  it("are not counted as waiting for the owner", async () => {
    const { ownerId } = await expiredRequest();
    expect(await countPendingForOwner(ownerId)).toBe(0);
    expect((await listItemsByOwner(ownerId))[0].pendingCount).toBe(0);
  });
});

describe("rejecting", () => {
  it("rejects a pending request, with no deposit created", async () => {
    const { ownerId, renterId, itemId } = await world();
    const { id } = await book(itemId, renterId, "2030-01-01", "2030-01-03");

    expect(await rejectBooking(id, ownerId)).toBe("done");
    expect(await statusOf(id)).toBe("rejected");
    expect(await findDepositByBooking(id)).toBeNull();
  });

  it("cannot reject someone else's item, or an already approved booking", async () => {
    const { ownerId, renterId, otherId, itemId } = await world();
    const { id } = await book(itemId, renterId, "2030-01-01", "2030-01-03");
    expect(await rejectBooking(id, otherId)).toBe("not-allowed");

    await approveBooking(id, ownerId);
    expect(await rejectBooking(id, ownerId)).toBe("not-allowed");
    expect(await statusOf(id)).toBe("approved");
  });
});

describe("cancelling (BR-11)", () => {
  it("lets the renter cancel while pending, with nothing to refund", async () => {
    const { renterId, itemId } = await world();
    const { id } = await book(itemId, renterId, "2030-01-01", "2030-01-03");

    expect(await cancelBooking(id, renterId)).toBe("done");
    expect(await statusOf(id)).toBe("cancelled");
  });

  it("refunds the deposit in full when an approved booking is cancelled", async () => {
    const { ownerId, renterId, itemId } = await world();
    const { id } = await book(itemId, renterId, "2030-01-01", "2030-01-03");
    await approveBooking(id, ownerId);

    expect(await cancelBooking(id, renterId)).toBe("done");
    const deposit = await findDepositByBooking(id);
    expect(deposit?.status).toBe("refunded");
    expect(Number(deposit?.refundedAmount)).toBe(DEPOSIT);
  });

  it("lets the owner cancel an approved booking too", async () => {
    const { ownerId, renterId, itemId } = await world();
    const { id } = await book(itemId, renterId, "2030-01-01", "2030-01-03");
    await approveBooking(id, ownerId);

    expect(await cancelBooking(id, ownerId)).toBe("done");
    expect((await findDepositByBooking(id))?.status).toBe("refunded");
  });

  it("frees the dates, so the item can be approved for the same range again", async () => {
    const { ownerId, renterId, otherId, itemId } = await world();
    const { id: first } = await book(itemId, renterId, "2030-04-01", "2030-04-05");
    await approveBooking(first, ownerId);
    await cancelBooking(first, renterId);

    const { id: second } = await book(itemId, otherId, "2030-04-01", "2030-04-05");
    expect(await approveBooking(second, ownerId)).toBe("approved");
  });

  it("refuses for an unrelated user, and once the rental is active", async () => {
    const { ownerId, renterId, otherId, itemId } = await world();
    const { id } = await book(itemId, renterId, todayISO(), todayISO());
    expect(await cancelBooking(id, otherId)).toBe("not-allowed");

    await approveBooking(id, ownerId);
    await handOverBooking(id, ownerId);
    expect(await cancelBooking(id, renterId)).toBe("not-allowed");
    expect(await statusOf(id)).toBe("active");
  });

  it("does not let the owner cancel a request that is still pending", async () => {
    const { ownerId, renterId, itemId } = await world();
    const { id } = await book(itemId, renterId, "2030-01-01", "2030-01-03");
    expect(await cancelBooking(id, ownerId)).toBe("not-allowed");
  });
});

describe("handing over (BR-9)", () => {
  it("moves an approved booking to active and records the time", async () => {
    const { ownerId, renterId, itemId } = await world();
    const { id } = await book(itemId, renterId, todayISO(), todayISO());
    await approveBooking(id, ownerId);

    expect(await handOverBooking(id, ownerId)).toBe("done");
    const booking = await findBookingById(id);
    expect(booking?.status).toBe("active");
    expect(booking?.handedOverAt).not.toBeNull();
  });

  it("refuses before the start date, and allows it on the day itself (BOOK-4)", async () => {
    const { ownerId, renterId, itemId } = await world();
    const { id: early } = await book(itemId, renterId, daysFromToday(1), daysFromToday(3));
    await approveBooking(early, ownerId);
    expect(await handOverBooking(early, ownerId)).toBe("not-allowed");
    expect(await statusOf(early)).toBe("approved");

    const { id: today } = await book(itemId, renterId, todayISO(), todayISO());
    await approveBooking(today, ownerId);
    expect(await handOverBooking(today, ownerId)).toBe("done");
  });

  it("cannot hand over a pending booking, or one belonging to another owner", async () => {
    const { ownerId, renterId, otherId, itemId } = await world();
    const { id } = await book(itemId, renterId, todayISO(), todayISO());
    expect(await handOverBooking(id, ownerId)).toBe("not-allowed"); // still pending

    await approveBooking(id, ownerId);
    expect(await handOverBooking(id, otherId)).toBe("not-allowed");
    expect(await statusOf(id)).toBe("approved");
  });
});

describe("booking lists and clash check", () => {
  it("shows a booking to its renter and to the item's owner, but not to anyone else", async () => {
    const { ownerId, renterId, otherId, itemId } = await world();
    await book(itemId, renterId, "2030-01-01", "2030-01-03");

    expect(await listBookingsForRenter(renterId)).toHaveLength(1);
    expect(await listBookingsForOwner(ownerId)).toHaveLength(1);
    expect(await listBookingsForRenter(otherId)).toHaveLength(0);
    expect(await listBookingsForOwner(otherId)).toHaveLength(0);
  });

  it("opens a single booking for its renter and owner only (RET-2 detail page)", async () => {
    const { ownerId, renterId, otherId, itemId } = await world();
    const { id } = await book(itemId, renterId, "2030-01-01", "2030-01-03");

    expect((await findBookingForParticipant(id, renterId))?.id).toBe(id);
    expect((await findBookingForParticipant(id, ownerId))?.id).toBe(id);
    expect(await findBookingForParticipant(id, otherId)).toBeNull();
  });

  it("shows contact details only while the booking is approved or active, and never to others (BR-19)", async () => {
    const { ownerId, renterId, otherId, itemId } = await world();
    await query("UPDATE users SET phone = '9800000001' WHERE id = $1", [ownerId]);
    const { id } = await book(itemId, renterId, todayISO(), todayISO());
    const none = { ownerEmail: null, ownerPhone: null, renterEmail: null, renterPhone: null };

    expect(await findBookingForParticipant(id, renterId)).toMatchObject(none); // still pending

    await approveBooking(id, ownerId);
    const booking = await findBookingForParticipant(id, renterId);
    expect(booking?.ownerPhone).toBe("9800000001");
    expect(booking?.ownerEmail).toContain("@test.local");
    expect(booking?.renterEmail).toContain("@test.local");
    expect(booking?.renterPhone).toBeNull(); // optional when registering
    expect(await findBookingForParticipant(id, otherId)).toBeNull();

    await handOverBooking(id, ownerId);
    expect((await findBookingForParticipant(id, renterId))?.ownerPhone).toBe("9800000001");

    await query("UPDATE bookings SET status = 'completed' WHERE id = $1", [id]);
    expect(await findBookingForParticipant(id, renterId)).toMatchObject(none);
  });

  it("includes the item, the other party and the deposit in the list", async () => {
    const { ownerId, renterId, itemId } = await world();
    const { id } = await book(itemId, renterId, "2030-01-01", "2030-01-03");
    await approveBooking(id, ownerId);

    const [row] = await listBookingsForRenter(renterId);
    expect(row.itemTitle).toBe("Bosch Drill");
    expect(row.ownerId).toBe(ownerId);
    expect(row.renterName).toBeTruthy();
    expect(row.depositStatus).toBe("held");
    expect(row.startDate).toBe("2030-01-01"); // a plain date, not a timestamp
  });

  it("reports a clash only for approved or active bookings", async () => {
    const { ownerId, renterId, itemId } = await world();
    const { id } = await book(itemId, renterId, "2030-05-10", "2030-05-15");

    expect(await hasClashingBooking(itemId, "2030-05-12", "2030-05-18")).toBe(false); // still pending
    await approveBooking(id, ownerId);
    expect(await hasClashingBooking(itemId, "2030-05-15", "2030-05-18")).toBe(true);  // shares a day
    expect(await hasClashingBooking(itemId, "2030-05-16", "2030-05-18")).toBe(false); // starts after
  });
});
