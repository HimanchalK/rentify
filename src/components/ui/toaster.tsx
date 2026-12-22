"use client";

import { Toaster as Sonner } from "sonner";

// Where toasts appear, once for the whole site (in the root layout). Bottom right, so
// it never covers a page's title or main button. Hovering a toast pauses it; the × closes it.
export function Toaster() {
  return (
    <Sonner
      theme="system"
      position="bottom-right"
      duration={5000}
      closeButton
      style={{
        "--normal-bg": "var(--popover)",
        "--normal-text": "var(--popover-foreground)",
        "--normal-border": "var(--border)",
        "--border-radius": "var(--radius)",
        fontFamily: "inherit",
      } as React.CSSProperties}
      toastOptions={{
        classNames: {
          success: "[&_[data-icon]]:text-brand",
          error: "[&_[data-icon]]:text-destructive",
        },
      }}
    />
  );
}
