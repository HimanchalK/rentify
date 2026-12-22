"use client";

import { useEffect, useRef, useState } from "react";
import { Dialog } from "@base-ui/react/dialog";
import { drawPhoto } from "@/components/photos/draw";
import { Button } from "@/components/ui/button";
import { moveCrop, turnedSize, type PhotoEdit } from "@/lib/photo";

const PREVIEW_SIDE = 900;

type Props = { file: File; edit: PhotoEdit; onApply: (edit: PhotoEdit) => void; onClose: () => void };

// The "Adjust photo" window: whole photo or 4:3 crop, zoom, position and rotation.
// It only changes numbers (PhotoEdit); the photo itself is made once, after Apply.
export function PhotoEditor({ file, edit: saved, onApply, onClose }: Props) {
  const [edit, setEdit] = useState(saved);
  const [photo, setPhoto] = useState<ImageBitmap | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const lastPoint = useRef<{ x: number; y: number } | null>(null); // null = not dragging

  // Open the file once, and free its memory when the window closes.
  useEffect(() => {
    let closed = false;
    let opened: ImageBitmap | undefined;
    createImageBitmap(file).then((bitmap) => {
      if (closed) return bitmap.close();
      opened = bitmap;
      setPhoto(bitmap);
    }, onClose);
    return () => {
      closed = true;
      opened?.close();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- onClose is a new function on every render
  }, [file]);

  // Draw again after every change.
  useEffect(() => {
    if (photo && canvas.current) drawPhoto(canvas.current, photo, edit, PREVIEW_SIDE);
  }, [photo, edit]);

  const change = (part: Partial<PhotoEdit>) => setEdit((now) => ({ ...now, ...part }));

  function move(dx: number, dy: number) {
    const width = canvas.current?.clientWidth;
    if (!photo || !width) return;
    setEdit((now) => ({ ...now, ...moveCrop(turnedSize(photo.width, photo.height, now.turns), now, dx, dy, width) }));
  }

  const arrows: Record<string, [number, number]> = { ArrowLeft: [12, 0], ArrowRight: [-12, 0], ArrowUp: [0, 12], ArrowDown: [0, -12] };

  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 animate-fade-in bg-black/60" />
        <Dialog.Popup className="fixed inset-x-4 top-1/2 z-50 mx-auto flex max-h-[calc(100dvh-2rem)] max-w-xl -translate-y-1/2 animate-fade-in flex-col gap-4 overflow-y-auto rounded-xl border bg-popover p-5 text-popover-foreground shadow-xl outline-none">
          <div className="space-y-1">
            <Dialog.Title className="font-heading text-lg font-semibold tracking-tight">Adjust photo</Dialog.Title>
            <Dialog.Description className="text-sm text-muted-foreground">
              {edit.crop ? "Drag the photo, or use the arrow keys, to choose the part you want." : "The whole photo is used. Nothing is cut off."}
            </Dialog.Description>
          </div>

          <div className="flex h-[min(24rem,45dvh)] items-center justify-center overflow-hidden rounded-lg bg-muted">
            <canvas
              ref={canvas}
              role="img"
              aria-label={edit.crop ? "Photo preview. Use the arrow keys to move the photo." : "Photo preview"}
              tabIndex={edit.crop ? 0 : -1}
              className={`max-h-full max-w-full outline-none focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-inset ${edit.crop ? "cursor-grab touch-none active:cursor-grabbing" : ""}`}
              onPointerDown={(e) => {
                if (!edit.crop || lastPoint.current) return; // ignore a second finger
                e.currentTarget.setPointerCapture(e.pointerId); // keep dragging outside the preview
                lastPoint.current = { x: e.clientX, y: e.clientY };
              }}
              onPointerMove={(e) => {
                if (!lastPoint.current || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
                move(e.clientX - lastPoint.current.x, e.clientY - lastPoint.current.y);
                lastPoint.current = { x: e.clientX, y: e.clientY };
              }}
              onLostPointerCapture={() => { lastPoint.current = null; }}
              onKeyDown={(e) => {
                const step = arrows[e.key];
                if (!edit.crop || !step) return;
                e.preventDefault(); // do not scroll the window as well
                move(...step);
              }}
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div role="group" aria-label="Shape" className="flex rounded-md border bg-muted p-0.5">
              {[{ crop: false, label: "Original" }, { crop: true, label: "Crop 4:3" }].map((shape) => (
                <button
                  key={shape.label}
                  type="button"
                  aria-pressed={edit.crop === shape.crop}
                  onClick={() => change({ crop: shape.crop })}
                  className="h-8 rounded-sm px-3 text-sm font-medium text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 aria-pressed:bg-background aria-pressed:text-foreground aria-pressed:shadow-xs"
                >
                  {shape.label}
                </button>
              ))}
            </div>
            <Button variant="outline" size="sm" onClick={() => change({ turns: (edit.turns + 1) % 4, x: 0.5, y: 0.5 })}>
              Rotate
            </Button>
            {edit.crop && (
              <label className="flex min-w-48 flex-1 items-center gap-3 text-sm font-medium">
                Zoom
                <input
                  type="range" min={1} max={3} step={0.05}
                  value={edit.zoom}
                  onChange={(e) => change({ zoom: Number(e.target.value) })}
                  className="h-9 w-full cursor-pointer accent-primary"
                />
              </label>
            )}
          </div>

          <div className="flex justify-end gap-2 border-t pt-4">
            <Button variant="outline" onClick={onClose}>Cancel</Button>
            <Button onClick={() => onApply(edit)} disabled={!photo}>Apply</Button>
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
