import { beforeEach, describe, expect, it } from "vitest";
import { addItemImages, findItemById, listItemsByOwner } from "@/db/queries/items";
import type { ItemInput } from "@/lib/validation/item";
import { createItemWithImages, updateItemWithImages } from "@/services/item-service";
import { resetDb } from "../helpers/db";
import { createScenario } from "../helpers/factories";

beforeEach(resetDb);

const OLD = ["/media/items/old-1.jpg", "/media/items/old-2.jpg"];

async function setup() {
  const scenario = await createScenario();
  await addItemImages(scenario.itemId, OLD);
  const input: ItemInput = {
    title: "New title",
    description: "",
    categoryId: scenario.categoryId,
    pricePerDay: 300,
    securityDeposit: 2000,
    condition: "good",
    city: "Kathmandu",
  };
  return { ...scenario, input };
}

describe("createItemWithImages", () => {
  it("creates the item together with its photos, in order", async () => {
    const { ownerId, input } = await setup();
    const paths = ["/media/items/a.jpg", "/media/items/b.jpg"];
    const { id } = await createItemWithImages(ownerId, input, paths);
    const item = await findItemById(id);
    expect(item?.title).toBe("New title");
    expect(item?.images).toEqual(paths);
  });

  it("does not create the item if saving a photo fails", async () => {
    const { ownerId, input } = await setup();
    const badPath = null as unknown as string; // image_path is NOT NULL, so the INSERT fails
    await expect(createItemWithImages(ownerId, input, [badPath])).rejects.toThrow();
    const titles = (await listItemsByOwner(ownerId)).map((item) => item.title);
    expect(titles).not.toContain("New title");
  });
});

describe("updateItemWithImages", () => {
  it("replaces the old photos and returns their paths", async () => {
    const { itemId, ownerId, input } = await setup();
    const replaced = await updateItemWithImages(itemId, ownerId, input, ["/media/items/new.jpg"]);
    expect(replaced?.sort()).toEqual(OLD);
    const item = await findItemById(itemId);
    expect(item?.title).toBe("New title");
    expect(item?.images).toEqual(["/media/items/new.jpg"]);
  });

  it("keeps the old photos when none are uploaded", async () => {
    const { itemId, ownerId, input } = await setup();
    expect(await updateItemWithImages(itemId, ownerId, input, [])).toEqual([]);
    const item = await findItemById(itemId);
    expect(item?.title).toBe("New title");
    expect(item?.images).toEqual(OLD);
  });

  it("changes nothing for someone who is not the owner", async () => {
    const { itemId, renterId, input } = await setup();
    expect(await updateItemWithImages(itemId, renterId, input, ["/media/items/new.jpg"])).toBeNull();
    const item = await findItemById(itemId);
    expect(item?.title).not.toBe("New title");
    expect(item?.images).toEqual(OLD);
  });

  it("rolls back the text and the photos if saving a photo fails", async () => {
    const { itemId, ownerId, input } = await setup();
    const badPath = null as unknown as string; // image_path is NOT NULL, so the INSERT fails
    await expect(updateItemWithImages(itemId, ownerId, input, [badPath])).rejects.toThrow();
    const item = await findItemById(itemId);
    expect(item?.title).not.toBe("New title");
    expect(item?.images).toEqual(OLD);
  });
});
