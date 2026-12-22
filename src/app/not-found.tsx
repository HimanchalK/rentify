import Link from "next/link";
import { Page } from "@/components/layout/page";
import { buttonVariants } from "@/components/ui/button";

// Shown for unknown URLs and whenever a page calls notFound() (including pages a user
// is not allowed to see, so they cannot tell the difference).
export default function NotFound() {
  return (
    <Page width="form" className="items-center justify-center gap-4 text-center">
      <h1 className="font-heading text-title font-semibold tracking-tight">Page not found</h1>
      <p className="text-muted-foreground">That page does not exist, or you do not have access to it.</p>
      <Link href="/" className={buttonVariants({ variant: "outline" })}>Back to the home page</Link>
    </Page>
  );
}
