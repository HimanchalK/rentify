import { cn } from "@/lib/utils";

// Shows a photo of any shape in a 3:2 frame without cutting anything off. The empty space
// beside a tall photo is filled with a blurred copy of the same photo (downloaded once).
export function WholePhoto({ src, alt, className }: { src: string; alt: string; className?: string }) {
  return (
    <div className={cn("relative aspect-[3/2] overflow-hidden bg-muted", className)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt="" aria-hidden className="absolute inset-0 size-full scale-125 object-cover opacity-50 blur-2xl" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={alt} className="relative size-full object-contain" />
    </div>
  );
}
