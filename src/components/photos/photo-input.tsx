"use client";

import { useEffect, useRef, useState } from "react";
import { makePhotoFile } from "@/components/photos/draw";
import { PhotoEditor } from "@/components/photos/photo-editor";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NO_EDIT, type PhotoEdit } from "@/lib/photo";

type Photo = {
  id: string;
  original: File; // as picked; every edit starts from it, so quality is never lost twice
  edit: PhotoEdit;
  file: File; // what is uploaded: edited and made smaller
  url: string; // shows `file` on the page
};

type Props = {
  id: string; // also the name of the form field
  max?: number;
  allowCrop?: boolean; // off for ID documents, so no part of an ID gets cut off by accident
  maxSide: number; // longest side of the uploaded photo, in pixels
  required?: boolean;
  hintId?: string;
};

// A normal file field, plus a preview of each photo with Adjust and Remove. The edited files
// are put back INTO that field, so the form sends them exactly as if they had been picked.
// Without JavaScript it is still a working file field. The server checks every file again.
export function PhotoInput({ id, max = 1, allowCrop = false, maxSide, required, hintId }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const latest = useRef<Photo[]>([]); // the same list as `photos`, but never out of date after an await
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [editing, setEditing] = useState<Photo | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  // A page cannot build a file field's list by hand, but it can hand over a DataTransfer's list.
  function fillInput() {
    if (!input.current) return;
    const transfer = new DataTransfer();
    for (const photo of latest.current) transfer.items.add(photo.file);
    input.current.files = transfer.files;
  }

  function save(next: Photo[]) {
    for (const old of latest.current) if (!next.some((photo) => photo.url === old.url)) URL.revokeObjectURL(old.url);
    latest.current = next;
    setPhotos(next);
    fillInput();
  }

  // React empties the form after its action has run. If the server found a mistake, the form is
  // still here, so put the photos back: nobody should have to pick them twice.
  useEffect(() => {
    const form = input.current?.form;
    const refill = () => setTimeout(fillInput); // "reset" fires just before the fields are emptied
    form?.addEventListener("reset", refill);
    return () => form?.removeEventListener("reset", refill);
  }, []);

  useEffect(() => () => latest.current.forEach((photo) => URL.revokeObjectURL(photo.url)), []);

  // Runs `work` while the form cannot be sent, so half-finished photos are never uploaded.
  async function whileBusy(work: () => Promise<void>) {
    setBusy(true);
    setMessage("");
    input.current?.setCustomValidity("Please wait, the photo is still being prepared.");
    try {
      await work();
    } finally {
      input.current?.setCustomValidity("");
      setBusy(false);
    }
  }

  async function addFiles(picked: File[]) {
    const kept = max === 1 && picked.length > 0 ? [] : latest.current; // a single photo is swapped
    const added: Photo[] = [];
    const problems: string[] = [];
    if (kept.length + picked.length > max) problems.push(`Only ${max} photo${max === 1 ? "" : "s"} can be added.`);

    await whileBusy(async () => {
      for (const original of picked.slice(0, max - kept.length)) {
        try {
          if (!["image/jpeg", "image/png"].includes(original.type)) throw new Error("wrong type");
          const file = await makePhotoFile(original, NO_EDIT, maxSide);
          added.push({ id: crypto.randomUUID(), original, edit: NO_EDIT, file, url: URL.createObjectURL(file) });
        } catch {
          problems.push(`"${original.name}" is not a JPG or PNG photo that can be opened.`);
        }
      }
      save(added.length > 0 ? [...kept, ...added] : latest.current);
    });
    setMessage(problems.join(" "));
  }

  async function applyEdit(photo: Photo, edit: PhotoEdit) {
    setEditing(null);
    await whileBusy(async () => {
      try {
        const file = await makePhotoFile(photo.original, edit, maxSide);
        const changed = { ...photo, edit, file, url: URL.createObjectURL(file) };
        save(latest.current.map((p) => (p.id === photo.id ? changed : p)));
      } catch {
        setMessage("That photo could not be changed.");
      }
    });
  }

  return (
    <div className="space-y-3" aria-busy={busy}>
      <Input
        ref={input}
        id={id}
        name={id}
        type="file"
        accept="image/png,image/jpeg"
        multiple={max > 1}
        required={required}
        aria-describedby={hintId}
        onChange={(e) => addFiles(Array.from(e.target.files ?? []))}
        className="h-auto cursor-pointer border-dashed px-4 py-3"
      />
      <p role="status" className={message ? "text-sm break-words text-destructive" : "text-sm text-muted-foreground empty:hidden"}>
        {message || (busy ? "Preparing photo..." : "")}
      </p>

      {photos.length > 0 && (
        <ul className={max > 1 ? "grid grid-cols-2 gap-3" : "max-w-xs"}>
          {photos.map((photo, i) => (
            <li key={photo.id} className="animate-rise space-y-2 rounded-lg border bg-card p-2">
              <div className="relative">
                {/* The main item photo is shown cut to 4:3, exactly as its card in search will be. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={photo.url} alt={`Photo ${i + 1}: ${photo.original.name}`}
                     className={`aspect-[4/3] w-full rounded-md bg-muted ${allowCrop && i === 0 ? "object-cover" : "object-contain"}`} />
                {max > 1 && i === 0 && <span className="absolute top-1.5 left-1.5 rounded-full bg-background"><Badge>Main photo</Badge></span>}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={busy}
                  aria-label={`${allowCrop ? "Adjust" : "Rotate"} photo ${i + 1}`}
                  onClick={() => allowCrop ? setEditing(photo) : applyEdit(photo, { ...photo.edit, turns: (photo.edit.turns + 1) % 4 })}
                >
                  {allowCrop ? "Adjust" : "Rotate"}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={busy}
                  aria-label={`Remove photo ${i + 1}`}
                  onClick={() => { setMessage(""); save(latest.current.filter((p) => p.id !== photo.id)); }}
                >
                  Remove
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {editing && (
        <PhotoEditor
          file={editing.original}
          edit={editing.edit}
          onApply={(edit) => applyEdit(editing, edit)}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}
