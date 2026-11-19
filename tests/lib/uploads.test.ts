import { describe, expect, it } from "vitest";
import { checkImageUpload, MAX_IMAGE_BYTES } from "@/lib/uploads";

const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const JPG = [0xff, 0xd8, 0xff, 0xe0];

const fileOf = (bytes: number[] | Uint8Array, type: string, name = "doc") =>
  new File([new Uint8Array(bytes)], name, { type });

describe("checkImageUpload", () => {
  it("accepts a PNG and a JPG", async () => {
    const png = await checkImageUpload(fileOf(PNG, "image/png"));
    const jpg = await checkImageUpload(fileOf(JPG, "image/jpeg"));
    expect(png).toMatchObject({ ok: true, ext: "png" });
    expect(jpg).toMatchObject({ ok: true, ext: "jpg" });
  });

  it("rejects a missing or empty file", async () => {
    expect((await checkImageUpload(null)).ok).toBe(false);
    expect((await checkImageUpload(fileOf([], "image/png"))).ok).toBe(false);
  });

  it("rejects other file types", async () => {
    const result = await checkImageUpload(fileOf(PNG, "application/pdf"));
    expect(result).toMatchObject({ ok: false, error: "Only JPG or PNG images are allowed" });
  });

  it("rejects a file bigger than 5 MB", async () => {
    const big = new Uint8Array(MAX_IMAGE_BYTES + 1);
    big.set(PNG);
    expect((await checkImageUpload(fileOf(big, "image/png"))).ok).toBe(false);
  });

  it("rejects a fake image: declared as PNG but the bytes are text", async () => {
    const text = Array.from(new TextEncoder().encode("<script>alert(1)</script>"));
    expect(await checkImageUpload(fileOf(text, "image/png"))).toMatchObject({
      ok: false,
      error: "The file is not a valid JPG or PNG image",
    });
  });

  it("rejects a JPG declared as PNG", async () => {
    expect((await checkImageUpload(fileOf(JPG, "image/png"))).ok).toBe(false);
  });
});
