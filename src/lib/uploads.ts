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

// Uploads live in storage/, outside public/, so none of them can be opened by a URL of their own.
const inStorage = (folder: string, filename: string) =>
  path.join(process.cwd(), "storage", folder, path.basename(filename)); // basename stops "../" tricks

// Saves under a random name (never the user's file name) and returns that name.
async function save(folder: string, bytes: Buffer, ext: string): Promise<string> {
  const filename = `${randomUUID()}.${ext}`;
  await mkdir(path.join(process.cwd(), "storage", folder), { recursive: true });
  await writeFile(inStorage(folder, filename), bytes, { flag: "wx" });
  return filename;
}

async function read(folder: string, filename: string): Promise<{ bytes: Buffer; contentType: string } | null> {
  const ext = path.extname(filename).toLowerCase();
  const contentType = ext === ".png" ? "image/png" : ext === ".jpg" ? "image/jpeg" : null;
  if (!contentType) return null;
  try {
    return { bytes: await readFile(inStorage(folder, filename)), contentType };
  } catch {
    return null;
  }
}

const remove = (folder: string, filename: string): Promise<void> =>
  unlink(inStorage(folder, filename)).catch(() => {});

// ID documents are PRIVATE: only the admin-only route handler reads them back.
export const saveVerificationDocument = (bytes: Buffer, ext: string) => save("verification", bytes, ext);
export const readVerificationDocument = (filename: string) => read("verification", filename);
export const deleteVerificationDocument = (filename: string) => remove("verification", filename);

// Item photos are shown to everyone, but a route handler reads them from disk too: files
// written after a production build are not picked up from public/.
export const ITEM_IMAGE_URL = "/media/items/";

// Returns the URL path to store, for example "/media/items/<uuid>.jpg".
export const saveItemImage = async (bytes: Buffer, ext: string) => ITEM_IMAGE_URL + (await save("items", bytes, ext));
export const readItemImage = (filename: string) => read("items", filename);

// Only ever called with paths this app wrote; anything else is ignored.
export async function deleteItemImage(urlPath: string): Promise<void> {
  if (urlPath.startsWith(ITEM_IMAGE_URL)) await remove("items", urlPath);
}
