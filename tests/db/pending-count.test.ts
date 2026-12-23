import { beforeEach, expect, it } from "vitest";
import { countPendingForOwner } from "@/db/queries/bookings";
import { resetDb } from "../helpers/db";
import { createBooking, createScenario } from "../helpers/factories";

beforeEach(resetDb);

it("counts only pending requests, and only on the owner's own items", async () => {
  const mine = await createScenario();
  const other = await createScenario();
  await createBooking(mine.itemId, mine.renterId, "2030-01-01", "2030-01-03", "pending");
  await createBooking(mine.itemId, mine.renterId, "2030-01-05", "2030-01-06", "pending");
  await createBooking(mine.itemId, mine.renterId, "2030-02-01", "2030-02-03", "approved");
  await createBooking(other.itemId, other.renterId, "2030-01-01", "2030-01-03", "pending");

  expect(await countPendingForOwner(mine.ownerId)).toBe(2);
  expect(await countPendingForOwner(mine.renterId)).toBe(0); // renting is not owning
});
