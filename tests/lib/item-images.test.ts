import { mkdtemp, readdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { deleteItemImage, ITEM_IMAGE_URL, readItemImage, saveItemImage } from "@/lib/uploads";

// The helpers read and write under process.cwd(), so the test runs in a temp folder.
const originalCwd = process.cwd();
let dir: string;

beforeAll(async () => {
  dir = await mkdtemp(path.join(tmpdir(), "rentify-"));
  process.chdir(dir);
});
afterAll(() => process.chdir(originalCwd));

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 1, 2, 3]);

describe("item image storage", () => {
  it("saves under a random name and reads the same bytes back", async () => {
    const urlPath = await saveItemImage(PNG, "png");
    expect(urlPath.startsWith(ITEM_IMAGE_URL)).toBe(true);
    expect(urlPath).toMatch(/[0-9a-f-]{36}\.png$/);

    const file = await readItemImage(path.basename(urlPath));
    expect(file?.contentType).toBe("image/png");
    expect(file?.bytes.equals(PNG)).toBe(true);
  });

  it("gives a different name to each upload", async () => {
    const a = await saveItemImage(PNG, "png");
    const b = await saveItemImage(PNG, "png");
    expect(a).not.toBe(b);
  });

  it("refuses to read outside its own folder", async () => {
    await writeFile(path.join(dir, "secret.png"), PNG);
    expect(await readItemImage("../secret.png")).toBeNull();
    expect(await readItemImage("../../etc/passwd")).toBeNull();
  });

  it("ignores unknown file types", async () => {
    expect(await readItemImage("notes.txt")).toBeNull();
  });

  it("deletes a file it wrote, and ignores any other path", async () => {
    const urlPath = await saveItemImage(PNG, "png");
    await deleteItemImage(urlPath);
    expect(await readItemImage(path.basename(urlPath))).toBeNull();

    await writeFile(path.join(dir, "keep.png"), PNG);
    await deleteItemImage("/etc/passwd");
    await deleteItemImage("keep.png");
    expect((await readdir(dir)).includes("keep.png")).toBe(true);
  });
});
