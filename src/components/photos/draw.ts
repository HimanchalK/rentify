import { cropBox, fitWithin, turnedSize, type PhotoEdit } from "@/lib/photo";

// Draws the edited photo onto a canvas. The editor's preview and the final file both use
// this one function, so what you see is what gets uploaded.
export function drawPhoto(canvas: HTMLCanvasElement, photo: ImageBitmap, edit: PhotoEdit, maxSide: number) {
  const size = turnedSize(photo.width, photo.height, edit.turns);
  const box = cropBox(size, edit);
  const out = fitWithin(box, maxSide);
  canvas.width = out.width;
  canvas.height = out.height;

  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("This browser cannot edit photos");
  ctx.imageSmoothingQuality = "high";
  ctx.fillStyle = "white"; // JPG has no transparency, so see-through parts of a PNG turn white
  ctx.fillRect(0, 0, out.width, out.height);

  // Read from the bottom up: draw the photo around its own centre, turn it, put that centre
  // in the middle of the turned photo, move the box's corner to 0,0 and shrink it all to fit.
  ctx.scale(out.width / box.width, out.height / box.height);
  ctx.translate(-box.left, -box.top);
  ctx.translate(size.width / 2, size.height / 2);
  ctx.rotate((edit.turns * Math.PI) / 2);
  ctx.drawImage(photo, -photo.width / 2, -photo.height / 2);
}

// The picked file with its edits applied, as a new and smaller JPG. Drawing it again also
// leaves out hidden data, such as the GPS position a phone stores in a photo.
export async function makePhotoFile(original: File, edit: PhotoEdit, maxSide: number): Promise<File> {
  const photo = await createImageBitmap(original); // fails if the file is not really an image
  try {
    const canvas = document.createElement("canvas");
    drawPhoto(canvas, photo, edit, maxSide);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.86));
    if (!blob) throw new Error("The photo could not be saved");
    return new File([blob], `${original.name.replace(/\.[^.]+$/, "")}.jpg`, { type: "image/jpeg" });
  } finally {
    photo.close(); // frees the memory now instead of some time later
  }
}
