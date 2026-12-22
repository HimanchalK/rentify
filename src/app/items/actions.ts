"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { isDeleteBlocked } from "@/db/errors";
import {
  deleteItem,
  findItemById,
  setItemActive,
} from "@/db/queries/items";
import { requireUser, requireVerified } from "@/lib/auth/guards";
import { checkImageUpload, deleteItemImage, MAX_ITEM_IMAGES, saveItemImage } from "@/lib/uploads";
import { itemSchema } from "@/lib/validation/item";
import { idSchema } from "@/lib/validation/verification";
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
      await Promise.all(saved.map(deleteItemImage)); // no half-finished uploads
      return { ok: false, error: check.error };
    }
    saved.push(await saveItemImage(check.bytes, check.ext));
  }
  return { ok: true, paths: saved };
}

function formValues(raw: Record<string, string>) {
  return {
    title: raw.title ?? "",
    description: raw.description ?? "",
    categoryId: raw.categoryId ?? "",
    pricePerDay: raw.pricePerDay ?? "",
    securityDeposit: raw.securityDeposit ?? "",
    condition: raw.condition ?? "",
    city: raw.city ?? "",
  };
}

export async function createItemAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireVerified(); // only verified users may list (BR-1)

  const raw = Object.fromEntries(
    Array.from(formData.entries()).filter(([, v]) => typeof v === "string")
  ) as Record<string, string>;
  const values = formValues(raw);

  const parsed = itemSchema.safeParse(raw);
  if (!parsed.success) return { fieldErrors: z.flattenError(parsed.error).fieldErrors, values };

  const images = await saveUploadedImages(formData);
  if (!images.ok) return { fieldErrors: { images: [images.error] }, values };

  let itemId: string;
  try {
    const item = await createItemWithImages(user.id, parsed.data, images.paths);
    itemId = item.id;
  } catch (err) {
    await Promise.all(images.paths.map(deleteItemImage));
    throw err;
  }

  revalidatePath("/items");
  redirect(`/items/${itemId}`);
}

export async function updateItemAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();

  const id = idSchema.safeParse(formData.get("itemId"));
  if (!id.success) return { error: "That item could not be found." };

  const raw = Object.fromEntries(
    Array.from(formData.entries()).filter(([, v]) => typeof v === "string")
  ) as Record<string, string>;
  const values = formValues(raw);

  const parsed = itemSchema.safeParse(raw);
  if (!parsed.success) return { fieldErrors: z.flattenError(parsed.error).fieldErrors, values };

  const images = await saveUploadedImages(formData);
  if (!images.ok) return { fieldErrors: { images: [images.error] }, values };

  // The owner id is part of the UPDATE, so someone else's item never matches.
  let replaced: string[] | null;
  try {
    replaced = await updateItemWithImages(id.data, user.id, parsed.data, images.paths);
  } catch (err) {
    await Promise.all(images.paths.map(deleteItemImage)); // nothing was saved, so drop the new files
    throw err;
  }
  if (!replaced) {
    await Promise.all(images.paths.map(deleteItemImage));
    return { error: "That item could not be found." };
  }
  // Only now that the change is committed is it safe to delete the old files.
  await Promise.all(replaced.map(deleteItemImage));

  revalidatePath("/items");
  revalidatePath(`/items/${id.data}`);
  redirect(`/items/${id.data}`);
}

export async function setActiveAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const id = idSchema.safeParse(formData.get("itemId"));
  if (!id.success) redirect("/items/mine");

  await setItemActive(id.data, user.id, formData.get("isActive") === "true");
  revalidatePath("/items");
  revalidatePath(`/items/${id.data}`);
  redirect("/items/mine");
}

export async function deleteItemAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const id = idSchema.safeParse(formData.get("itemId"));
  if (!id.success) redirect("/items/mine");

  const item = await findItemById(id.data);
  if (!item || item.ownerId !== user.id) redirect("/items/mine");

  // BR-15: an item with booking history stays, so the history stays too. The database
  // refuses the delete, and we turn that error into a friendly message.
  try {
    await deleteItem(id.data, user.id);
  } catch (err) {
    if (isDeleteBlocked(err)) redirect(`/items/${id.data}?error=has-bookings`);
    throw err;
  }
  await Promise.all(item.images.map(deleteItemImage));
  revalidatePath("/items");
  redirect("/items/mine");
}
