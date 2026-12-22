// The arithmetic behind the photo editor. No browser code here, so it can be tested.

export type Size = { width: number; height: number };

export type PhotoEdit = {
  turns: number; // quarter turns clockwise: 0, 1, 2 or 3
  crop: boolean; // false = the whole photo, true = a 4:3 part of it
  zoom: number; // 1 = the largest 4:3 box that fits, 2 = half as wide, and so on
  x: number; // where the box sits: 0 = far left, 0.5 = centre, 1 = far right
  y: number; // the same from top to bottom
};

export const NO_EDIT: PhotoEdit = { turns: 0, crop: false, zoom: 1, x: 0.5, y: 0.5 };

const CROP_RATIO = 4 / 3; // the shape of the photos on the browse page

// The photo's size after turning it. A quarter turn swaps width and height.
export function turnedSize(width: number, height: number, turns: number): Size {
  return turns % 2 === 0 ? { width, height } : { width: height, height: width };
}

// The part of the (turned) photo that is kept. x and y are fractions of the free space, so
// the box can never leave the photo, whatever the zoom is.
export function cropBox(size: Size, edit: PhotoEdit): Size & { left: number; top: number } {
  if (!edit.crop) return { left: 0, top: 0, ...size };
  const width = Math.min(size.width, size.height * CROP_RATIO) / edit.zoom;
  const height = width / CROP_RATIO;
  return { left: edit.x * (size.width - width), top: edit.y * (size.height - height), width, height };
}

// The new x and y after dragging the photo by (dx, dy) screen pixels on a preview that is
// `previewWidth` pixels wide. Dragging the photo right shows more of its left side.
export function moveCrop(size: Size, edit: PhotoEdit, dx: number, dy: number, previewWidth: number) {
  const box = cropBox(size, edit);
  const photoPixels = box.width / previewWidth; // one screen pixel is this many photo pixels
  const move = (at: number, by: number, free: number) =>
    free <= 0 ? at : Math.min(1, Math.max(0, at - (by * photoPixels) / free));
  return { x: move(edit.x, dx, size.width - box.width), y: move(edit.y, dy, size.height - box.height) };
}

// The same shape with its longest side at most `max`. Small photos are left alone.
export function fitWithin(size: Size, max: number): Size {
  const scale = Math.min(1, max / Math.max(size.width, size.height));
  return { width: Math.round(size.width * scale), height: Math.round(size.height * scale) };
}
