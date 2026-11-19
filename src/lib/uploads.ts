import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_ITEM_IMAGES = 4;

const IMAGE_TYPES = {
  "image/jpeg": { ext: "jpg", magic: [0xff, 0xd8, 0xff] },
  "image/png": { ext: "png", magic: [0x89, 0x50, 0x4e, 0x47] },
} as const;

export type ImageCheck =
  | { ok: true; ext: "jpg" | "png"; bytes: Buffer }
  | { ok: false; error: string };

// Checks an uploaded file: present, not too big, a JPG or PNG. The type the browser
// reports can be faked, so the first bytes of the file are checked as well.
export async function checkImageUpload(file: File | null | undefined): Promise<ImageCheck> {
  if (!file || file.size === 0) return { ok: false, error: "Choose an image to upload" };
  if (file.size > MAX_IMAGE_BYTES) return { ok: false, error: "The image is too large (5 MB maximum)" };

  const kind = IMAGE_TYPES[file.type as keyof typeof IMAGE_TYPES];
  if (!kind) return { ok: false, error: "Only JPG or PNG images are allowed" };

  const bytes = Buffer.from(await file.arrayBuffer());
  if (!kind.magic.every((byte, i) => bytes[i] === byte)) {
    return { ok: false, error: "The file is not a valid JPG or PNG image" };
  }
  return { ok: true, ext: kind.ext, bytes };
}

// ---------------------------------------------------------------------------
// ID documents: PRIVATE. They live outside public/, so they cannot be opened by
// URL. Only the admin-only route handler reads them back.
// ---------------------------------------------------------------------------
const VERIFICATION_DIR = path.join(process.cwd(), "storage", "verification");

// Saves under a random name (never the user's file name) and returns that name.
export async function saveVerificationDocument(bytes: Buffer, ext: string): Promise<string> {
  await mkdir(VERIFICATION_DIR, { recursive: true });
  const filename = `${randomUUID()}.${ext}`;
  await writeFile(path.join(VERIFICATION_DIR, filename), bytes, { flag: "wx" });
  return filename;
}

export async function readVerificationDocument(
  filename: string
): Promise<{ bytes: Buffer; contentType: string } | null> {
  const safeName = path.basename(filename); // never allow "../" tricks
  const ext = path.extname(safeName).toLowerCase();
  const contentType = ext === ".png" ? "image/png" : ext === ".jpg" ? "image/jpeg" : null;
  if (!contentType) return null;
  try {
    return { bytes: await readFile(path.join(VERIFICATION_DIR, safeName)), contentType };
  } catch {
    return null;
  }
}

export async function deleteVerificationDocument(filename: string): Promise<void> {
  await unlink(path.join(VERIFICATION_DIR, path.basename(filename))).catch(() => {});
}

// ---------------------------------------------------------------------------
// Item photos: shown to everyone, but still served by the app rather than from
// public/. Files written after a production build are not picked up from public/,
// so a route handler reads them from disk instead. Same behaviour in dev and in
// production, and the upload path is identical to the one used for ID documents.
// ---------------------------------------------------------------------------
const ITEM_DIR = path.join(process.cwd(), "storage", "items");

export const ITEM_IMAGE_URL = "/media/items/";

// Returns the URL path to store, for example "/media/items/<uuid>.jpg".
export async function saveItemImage(bytes: Buffer, ext: string): Promise<string> {
  await mkdir(ITEM_DIR, { recursive: true });
  const filename = `${randomUUID()}.${ext}`;
  await writeFile(path.join(ITEM_DIR, filename), bytes, { flag: "wx" });
  return `${ITEM_IMAGE_URL}${filename}`;
}

export async function readItemImage(
  filename: string
): Promise<{ bytes: Buffer; contentType: string } | null> {
  const safeName = path.basename(filename); // never allow "../" tricks
  const ext = path.extname(safeName).toLowerCase();
  const contentType = ext === ".png" ? "image/png" : ext === ".jpg" ? "image/jpeg" : null;
  if (!contentType) return null;
  try {
    return { bytes: await readFile(path.join(ITEM_DIR, safeName)), contentType };
  } catch {
    return null;
  }
}

// Only ever called with paths this app wrote; anything else is ignored.
export async function deleteItemImage(urlPath: string): Promise<void> {
  if (!urlPath.startsWith(ITEM_IMAGE_URL)) return;
  await unlink(path.join(ITEM_DIR, path.basename(urlPath))).catch(() => {});
}
