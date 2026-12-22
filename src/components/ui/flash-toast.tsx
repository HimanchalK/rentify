"use client";

import { useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { toast } from "sonner";

type Props = {
  param: "ok" | "error" | "required"; // the URL parameter this message belongs to
  tone: "success" | "error" | "info";
  message?: string; // chosen by the page, on the server; nothing is shown without one
};

// After an action, the server redirects to a URL like /dashboard?ok=approved. This shows the
// page's message for it as a toast, then takes the parameter out of the URL, so reloading the
// page does not show it again. The text never comes from the URL, only from the page's own list.
export function FlashToast({ param, tone, message }: Props) {
  const searchParams = useSearchParams(); // changes on every redirect, which runs the effect again

  useEffect(() => {
    // Read the real URL, not `searchParams`: it is already clean if the effect runs twice.
    const url = new URL(window.location.href);
    if (!message || !url.searchParams.has(param)) return;
    toast[tone](message);
    url.searchParams.delete(param);
    window.history.replaceState(null, "", url);
  }, [searchParams, param, tone, message]);

  return null;
}
