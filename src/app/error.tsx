"use client"; // error boundaries must be client components

import { useEffect } from "react";
import { Button } from "@/components/ui/button";

// Shown when a page throws an unexpected error. The details go to the console, never to
// the screen, so nothing about the database or the code leaks to the user (NFR-8).
export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-start gap-4 px-4 py-16">
      <h1 className="font-heading text-2xl font-bold">Something went wrong</h1>
      <p className="text-muted-foreground">Please try again. If it keeps happening, go back to the home page.</p>
      <Button onClick={() => retry()}>Try again</Button>
    </main>
  );
}
