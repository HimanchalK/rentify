import Link from "next/link";

// Shown for unknown URLs and whenever a page calls notFound() (including pages a user
// is not allowed to see, so they cannot tell the difference).
export default function NotFound() {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-start gap-4 px-4 py-16">
      <h1 className="font-heading text-2xl font-bold">Page not found</h1>
      <p className="text-muted-foreground">That page does not exist, or you do not have access to it.</p>
      <Link href="/" className="text-sm underline underline-offset-4">Back to the home page</Link>
    </main>
  );
}
