import { beforeEach, describe, expect, it } from "vitest";
import { query } from "@/db";
import { isDeleteBlocked } from "@/db/errors";
import {
  addItemImages,
  createItem,
  deleteItem,
  findItemById,
  listCategories,
  listItemsByOwner,
  setItemActive,
  updateItem,
} from "@/db/queries/items";
import type { ItemInput } from "@/lib/validation/item";
import { resetDb } from "../helpers/db";
import { createBooking, createCategory, createUser } from "../helpers/factories";

beforeEach(resetDb);

const input = (categoryId: string, over: Partial<ItemInput> = {}): ItemInput => ({
  title: "Bosch Drill",
  description: "Cordless drill with two batteries",
  categoryId,
  pricePerDay: 300,
  securityDeposit: 2000,
  condition: "good",
  city: "Kathmandu",
  ...over,
});

async function setup() {
  const ownerId = await createUser();
  const otherId = await createUser();
  const categoryId = await createCategory("Tools");
  const { id: itemId } = await createItem(ownerId, input(categoryId));
  return { ownerId, otherId, categoryId, itemId };
}

describe("item queries", () => {
  it("creates an item owned by the given user", async () => {
    const { ownerId, itemId } = await setup();
    const item = await findItemById(itemId);
    expect(item?.title).toBe("Bosch Drill");
    expect(item?.ownerId).toBe(ownerId);
    expect(item?.isActive).toBe(true);
    expect(item?.categoryName).toBe("Tools");
    expect(item?.images).toEqual([]);
    expect(item?.reviewCount).toBe(0);
  });

  it("returns null for an unknown item", async () => {
    expect(await findItemById("999999")).toBeNull();
  });

  it("lists categories in alphabetical order", async () => {
    await createCategory("Tools");
    await createCategory("Cameras");
    expect((await listCategories()).map((c) => c.name)).toEqual(["Cameras", "Tools"]);
  });

  it("keeps images in the order they were added", async () => {
    const { itemId } = await setup();
    await addItemImages(itemId, ["/uploads/items/a.jpg", "/uploads/items/b.jpg"]);
    expect((await findItemById(itemId))?.images).toEqual(["/uploads/items/a.jpg", "/uploads/items/b.jpg"]);
  });
});

describe("ownership (a user can only change their own items)", () => {
  it("lets the owner update the item", async () => {
    const { ownerId, itemId, categoryId } = await setup();
    expect(await updateItem(itemId, ownerId, input(categoryId, { title: "Updated", pricePerDay: 450 }))).toBe(true);
    const item = await findItemById(itemId);
    expect(item?.title).toBe("Updated");
    expect(Number(item?.pricePerDay)).toBe(450);
  });

  it("changes nothing when another user tries to update it", async () => {
    const { otherId, itemId, categoryId } = await setup();
    expect(await updateItem(itemId, otherId, input(categoryId, { title: "Hijacked" }))).toBe(false);
    expect((await findItemById(itemId))?.title).toBe("Bosch Drill");
  });

  it("changes nothing when another user tries to deactivate or delete it", async () => {
    const { otherId, itemId } = await setup();
    expect(await setItemActive(itemId, otherId, false)).toBe(false);
    expect(await deleteItem(itemId, otherId)).toBe(false);
    expect((await findItemById(itemId))?.isActive).toBe(true);
  });

  it("lets the owner deactivate and reactivate", async () => {
    const { ownerId, itemId } = await setup();
    expect(await setItemActive(itemId, ownerId, false)).toBe(true);
    expect((await findItemById(itemId))?.isActive).toBe(false);
    await setItemActive(itemId, ownerId, true);
    expect((await findItemById(itemId))?.isActive).toBe(true);
  });
});

describe("deleting (BR-15)", () => {
  it("deletes an item that has no bookings", async () => {
    const { ownerId, itemId } = await setup();
    expect(await deleteItem(itemId, ownerId)).toBe(true);
    expect(await findItemById(itemId)).toBeNull();
  });

  it("is refused by the database when the item has a booking, and the app recognises why", async () => {
    const { ownerId, itemId, otherId } = await setup();
    await createBooking(itemId, otherId, "2030-01-01", "2030-01-03", "completed");
    const err = await deleteItem(itemId, ownerId).catch((e: unknown) => e);
    expect(isDeleteBlocked(err)).toBe(true);
    expect(await findItemById(itemId)).not.toBeNull();
  });

  it("removes the item's images with it (ON DELETE CASCADE)", async () => {
    const { ownerId, itemId } = await setup();
    await addItemImages(itemId, ["/uploads/items/a.jpg"]);
    await deleteItem(itemId, ownerId);
    expect(await query("SELECT 1 FROM item_images WHERE item_id = $1", [itemId])).toHaveLength(0);
  });
});

describe("listItemsByOwner", () => {
  it("returns only that owner's items, including deactivated ones, with booking counts", async () => {
    const { ownerId, otherId, categoryId, itemId } = await setup();
    const { id: secondId } = await createItem(ownerId, input(categoryId, { title: "Tent" }));
    await createItem(otherId, input(categoryId, { title: "Someone else's" }));
    await setItemActive(secondId, ownerId, false);
    await createBooking(itemId, otherId, "2030-02-01", "2030-02-03", "pending");

    const mine = await listItemsByOwner(ownerId);
    expect(mine.map((i) => i.title).sort()).toEqual(["Bosch Drill", "Tent"]);
    expect(mine.find((i) => i.title === "Tent")?.isActive).toBe(false);
    const drill = mine.find((i) => i.title === "Bosch Drill");
    expect(drill?.bookingCount).toBe(1);
    expect(drill?.pendingCount).toBe(1);
  });
});
