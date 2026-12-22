import { cn } from "@/lib/utils";

// Soft tint + thin ring of the same colour.
const TONES = {
  neutral: "bg-muted text-muted-foreground ring-border",
  brand: "bg-brand/10 text-brand ring-brand/20",
  amber: "bg-amber-50 text-amber-800 ring-amber-600/20 dark:bg-amber-400/10 dark:text-amber-300 dark:ring-amber-400/20",
  sky: "bg-sky-50 text-sky-800 ring-sky-600/20 dark:bg-sky-400/10 dark:text-sky-300 dark:ring-sky-400/20",
  emerald: "bg-emerald-50 text-emerald-800 ring-emerald-600/20 dark:bg-emerald-400/10 dark:text-emerald-300 dark:ring-emerald-400/20",
  destructive: "bg-destructive/10 text-destructive ring-destructive/20",
};

export type BadgeTone = keyof typeof TONES;

// A small label for a state, e.g. "Approved". `dot` adds a coloured dot for quick scanning.
export function Badge({ tone = "neutral", dot = false, children }: {
  tone?: BadgeTone;
  dot?: boolean;
  children: React.ReactNode;
}) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset", TONES[tone])}>
      {dot && <span aria-hidden className="size-1.5 rounded-full bg-current" />}
      {children}
    </span>
  );
}

// How many things are waiting for this user. Shows nothing at zero, and "99+" above 99.
// `label` finishes the sentence for screen readers: "3 requests waiting".
export function CountBadge({ count, label }: { count: number; label: string }) {
  if (count <= 0) return null;
  return (
    // A new count means a new key, so React makes a new element and the badge pops again.
    <span key={count} className="relative inline-flex h-5 min-w-5 animate-pop items-center justify-center rounded-full bg-destructive px-1.5 text-xs font-semibold tabular-nums text-white dark:text-black">
      {count > 99 ? "99+" : count}
      <span className="sr-only"> {label}</span>
    </span>
  );
}
