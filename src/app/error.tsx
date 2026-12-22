"use client"; // error boundaries must be client components

import { useEffect } from "react";
import { Page } from "@/components/layout/page";
import { Button } from "@/components/ui/button";

// Shown when a page throws an unexpected error. The details go to the console, never to
// the screen, so nothing about the database or the code leaks to the user (NFR-8).
export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <Page width="form" className="items-center justify-center gap-4 text-center">
      <h1 className="font-heading text-title font-semibold tracking-tight">Something went wrong</h1>
      <p className="text-muted-foreground">Please try again. If it keeps happening, go back to the home page.</p>
      <Button onClick={() => retry()}>Try again</Button>
    </Page>
  );
}
