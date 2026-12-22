"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { isDeleteBlocked } from "@/db/errors";
import { deleteItem, findItemById, setItemActive } from "@/db/queries/items";
import { requireUser, requireVerified } from "@/lib/auth/guards";
import { checkImageUpload, deleteItemImage, MAX_ITEM_IMAGES, saveItemImage } from "@/lib/uploads";
import { itemSchema, type ItemInput } from "@/lib/validation/item";
import { parseForm } from "@/lib/validation/form";
import { idSchema } from "@/lib/validation/id";
import { createItemWithImages, updateItemWithImages } from "@/services/item-service";
import type { FormState } from "@/types/forms";

// Reads the "images" file inputs, checks each one, and saves the valid ones.
async function saveUploadedImages(formData: FormData): Promise<
  { ok: true; paths: string[] } | { ok: false; error: string }
> {
  const files = formData.getAll("images").filter((f): f is File => f instanceof File && f.size > 0);
  if (files.length > MAX_ITEM_IMAGES) {
    return { ok: false, error: `You can upload up to ${MAX_ITEM_IMAGES} photos` };
  }

  const saved: string[] = [];
  for (const file of files) {
    const check = await checkImageUpload(file);
    if (!check.ok) {
      await deletePhotos(saved); // no half-finished uploads
      return { ok: false, error: check.error };
    }
    saved.push(await saveItemImage(check.bytes, check.ext));
  }
  return { ok: true, paths: saved };
}

const FIELDS = ["title", "description", "categoryId", "pricePerDay", "securityDeposit", "condition", "city"];

// The part that creating and editing share: check the text fields, then save the photos.
async function readItemForm(formData: FormData): Promise<
  { failed: FormState } | { failed?: undefined; data: ItemInput; paths: string[] }
> {
  const form = parseForm(itemSchema, formData, FIELDS);
  if (form.failed) return form;

  const images = await saveUploadedImages(formData);
  if (!images.ok) return { failed: { fieldErrors: { images: [images.error] }, values: form.values } };
  return { data: form.data, paths: images.paths };
}

const deletePhotos = (paths: string[]) => Promise.all(paths.map(deleteItemImage));

// For the buttons that only send an item id (deactivate, delete).
function itemIdFrom(formData: FormData): string {
  const id = idSchema.safeParse(formData.get("itemId"));
  if (!id.success) redirect("/items/mine");
  return id.data;
}

export async function createItemAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireVerified(); // only verified users may list (BR-1)

  const form = await readItemForm(formData);
  if (form.failed) return form.failed;

  let itemId: string;
  try {
    const item = await createItemWithImages(user.id, form.data, form.paths);
    itemId = item.id;
  } catch (err) {
    await deletePhotos(form.paths);
    throw err;
  }

  revalidatePath("/items");
  redirect(`/items/${itemId}`);
}

export async function updateItemAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();

  const id = idSchema.safeParse(formData.get("itemId"));
  if (!id.success) return { error: "That item could not be found." };

  const form = await readItemForm(formData);
  if (form.failed) return form.failed;

  // The owner id is part of the UPDATE, so someone else's item never matches.
  let replaced: string[] | null;
  try {
    replaced = await updateItemWithImages(id.data, user.id, form.data, form.paths);
  } catch (err) {
    await deletePhotos(form.paths); // nothing was saved, so drop the new files
    throw err;
  }
  if (!replaced) {
    await deletePhotos(form.paths);
    return { error: "That item could not be found." };
  }
  // Only now that the change is committed is it safe to delete the old files.
  await deletePhotos(replaced);

  revalidatePath("/items");
  revalidatePath(`/items/${id.data}`);
  redirect(`/items/${id.data}`);
}

export async function setActiveAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const id = itemIdFrom(formData);

  await setItemActive(id, user.id, formData.get("isActive") === "true");
  revalidatePath("/items");
  revalidatePath(`/items/${id}`);
  redirect("/items/mine");
}

export async function deleteItemAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const id = itemIdFrom(formData);

  const item = await findItemById(id);
  if (!item || item.ownerId !== user.id) redirect("/items/mine");

  // BR-15: an item with booking history stays, so the history stays too. The database
  // refuses the delete, and we turn that error into a friendly message.
  try {
    await deleteItem(id, user.id);
  } catch (err) {
    if (isDeleteBlocked(err)) redirect(`/items/${id}?error=has-bookings`);
    throw err;
  }
  await deletePhotos(item.images);
  revalidatePath("/items");
  redirect("/items/mine");
}
