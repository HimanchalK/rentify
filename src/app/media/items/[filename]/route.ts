import { readItemImage } from "@/lib/uploads";

// Item photos are public, but they are served here rather than from public/ so that
// files uploaded after a production build are still found.
export async function GET(request: Request, { params }: { params: Promise<{ filename: string }> }) {
  const { filename } = await params;
  const file = await readItemImage(filename);
  // A photo whose file is missing (e.g. storage/ not seeded yet) shows the placeholder
  // instead of a broken-image icon.
  if (!file) return Response.redirect(new URL("/placeholder.svg", request.url), 307);

  return new Response(new Uint8Array(file.bytes), {
    headers: {
      "Content-Type": file.contentType,
      "Cache-Control": "public, max-age=3600",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
