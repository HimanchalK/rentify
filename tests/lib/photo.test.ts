import { describe, expect, it } from "vitest";
import { cropBox, fitWithin, moveCrop, turnedSize, type PhotoEdit } from "@/lib/photo";

const edit = (over: Partial<PhotoEdit> = {}): PhotoEdit => ({ turns: 0, crop: true, zoom: 1, x: 0.5, y: 0.5, ...over });

describe("turnedSize", () => {
  it("swaps width and height on a quarter turn, not on a half turn", () => {
    expect(turnedSize(3000, 4000, 1)).toEqual({ width: 4000, height: 3000 });
    expect(turnedSize(3000, 4000, 2)).toEqual({ width: 3000, height: 4000 });
  });
});

describe("cropBox", () => {
  it("keeps the whole photo when cropping is off", () => {
    expect(cropBox({ width: 3000, height: 4000 }, edit({ crop: false, zoom: 2 }))).toEqual({ left: 0, top: 0, width: 3000, height: 4000 });
  });

  it("takes a centred 4:3 box as wide as a tall photo", () => {
    expect(cropBox({ width: 3000, height: 4000 }, edit())).toEqual({ left: 0, top: 875, width: 3000, height: 2250 });
  });

  it("takes a centred 4:3 box as high as a wide photo", () => {
    expect(cropBox({ width: 4000, height: 1500 }, edit())).toEqual({ left: 1000, top: 0, width: 2000, height: 1500 });
  });

  it("gets smaller with zoom and stays inside the photo at the far corner", () => {
    const box = cropBox({ width: 3000, height: 4000 }, edit({ zoom: 2, x: 1, y: 1 }));
    expect(box).toEqual({ left: 1500, top: 2875, width: 1500, height: 1125 });
    expect(box.top + box.height).toBe(4000);
  });
});

describe("moveCrop", () => {
  const size = { width: 3000, height: 4000 };

  it("shows a higher part of the photo when it is dragged down", () => {
    // 175 px on a 600 px wide preview is 875 px of the photo: exactly up to its top edge.
    expect(moveCrop(size, edit(), 0, 175, 600)).toEqual({ x: 0.5, y: 0 });
  });

  it("stops at the edges", () => {
    expect(moveCrop(size, edit(), 0, 9999, 600).y).toBe(0);
    expect(moveCrop(size, edit(), 0, -9999, 600).y).toBe(1);
  });
});

describe("fitWithin", () => {
  it("shrinks the longest side and keeps the shape, but never enlarges", () => {
    expect(fitWithin({ width: 3000, height: 4000 }, 1600)).toEqual({ width: 1200, height: 1600 });
    expect(fitWithin({ width: 800, height: 600 }, 1600)).toEqual({ width: 800, height: 600 });
  });
});
