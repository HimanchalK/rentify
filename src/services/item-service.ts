import "server-only";
import { withTransaction } from "@/db";
import { addItemImages, createItem, replaceItemImages, updateItem } from "@/db/queries/items";
import type { ItemInput } from "@/lib/validation/item";

// Creating an item writes to two tables (items and item_images), so it runs as one
// transaction: if saving the photos fails, the item is not created either.
export async function createItemWithImages(
  ownerId: string,
  input: ItemInput,
  paths: string[]
): Promise<{ id: string }> {
  return withTransaction(async (tx) => {
    const item = await createItem(ownerId, input, tx);
    await addItemImages(item.id, paths, tx);
    return item;
  });
}

/**
 * Editing an item can touch two tables (items and item_images), so it runs as one
 * transaction: the text and the photos are saved together or not at all.
 * New photos REPLACE the old ones; with no new photos, the old ones are kept.
 * Returns the paths of the photos that were replaced, so the caller can delete those
 * files AFTER the commit. Returns null if the item is not this owner's.
 */
export async function updateItemWithImages(
  itemId: string,
  ownerId: string,
  input: ItemInput,
  newPaths: string[]
): Promise<string[] | null> {
  return withTransaction(async (tx) => {
    const updated = await updateItem(itemId, ownerId, input, tx);
    if (!updated) return null;
    if (newPaths.length === 0) return [];
    return replaceItemImages(itemId, newPaths, tx);
  });
}
