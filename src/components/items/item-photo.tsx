import { cn } from "@/lib/utils";

// The cut-out picture and colour for each category, by name. The pictures are fixed files in
// public/categories/, so the tiles look right whatever photos people upload.
const PICTURES: Record<string, { src: string; tile: string }> = {
  "Tools": { src: "/categories/tools.webp", tile: "bg-tile-sky" },
  "Electronics": { src: "/categories/electronics.webp", tile: "bg-tile-lilac" },
  "Camping & Outdoor": { src: "/categories/camping.webp", tile: "bg-tile-coral" },
  "Cameras": { src: "/categories/cameras.webp", tile: "bg-tile-mint" },
  "Sports & Fitness": { src: "/categories/sports.webp", tile: "bg-tile-coral" },
  "Musical Instruments": { src: "/categories/music.webp", tile: "bg-tile-mint" },
  "Kitchen & Events": { src: "/categories/kitchen.webp", tile: "bg-tile-sky" },
};

// A category added later has no picture yet: it gets a plain tile, not a broken image.
export function categoryPicture(name: string): { src: string | null; tile: string } {
  return PICTURES[name] ?? { src: null, tile: "bg-tile-lilac" };
}

// An item's main photo, cut to fill its frame so grids stay even whatever shape was uploaded.
// An item without a photo shows its category's picture instead of an empty grey box, and says
// so, because the picture is not the item itself. Tiny thumbnails leave the words out.
export function ItemPhoto({ src, categoryName, alt, small = false, className }: {
  src: string | null;
  categoryName: string;
  alt: string;
  small?: boolean;
  className?: string;
}) {
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt={alt} className={cn("size-full bg-muted object-cover", className)} />;
  }
  const picture = categoryPicture(categoryName);
  return (
    <div className={cn("relative flex size-full items-center justify-center", picture.tile, className)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {picture.src && <img src={picture.src} alt="" className="max-h-[60%] max-w-[60%] object-contain opacity-60" />}
      {!small && <span className="absolute bottom-2.5 left-2.5 rounded-full bg-background px-2.5 py-1 text-xs font-medium text-foreground">No photo yet</span>}
    </div>
  );
}
