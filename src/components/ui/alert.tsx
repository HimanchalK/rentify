import { cn } from "@/lib/utils";

const TONES = {
  error: "border-destructive/30 bg-destructive/5 text-destructive dark:bg-destructive/10",
  success: "border-brand/30 bg-brand/5 text-foreground dark:bg-brand/10",
  info: "border-border bg-muted text-foreground",
};

// A notice that stays on the page, for something that is still true, e.g. "this listing is
// deactivated". For something that just happened, show a toast instead.
// Errors get role="alert", so a screen reader reads them out as soon as they appear.
export function Alert({ tone = "info", className, children }: {
  tone?: keyof typeof TONES;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <p role={tone === "error" ? "alert" : "status"}
       className={cn("animate-rise rounded-md border px-3.5 py-2.5 text-sm break-words", TONES[tone], className)}>
      {children}
    </p>
  );
}
