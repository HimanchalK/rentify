import Link from "next/link";
import { cn } from "@/lib/utils";

// Every page uses one of these two widths. "wide" lines up with the navbar;
// "form" is narrower, because long form fields are hard to read.
const WIDTHS = { wide: "max-w-6xl", form: "max-w-2xl" };

export function Page({ width = "wide", className, children }: {
  width?: keyof typeof WIDTHS;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <main className={cn("mx-auto flex w-full flex-1 animate-fade-in flex-col gap-8 px-4 py-8 sm:px-6 sm:py-10", WIDTHS[width], className)}>
      {children}
    </main>
  );
}

// The page's h1, an optional line under it, and its main action on the right.
export function PageHeader({ title, description, action, back }: {
  title: React.ReactNode;
  description?: React.ReactNode;
  action?: React.ReactNode;
  back?: { href: string; label: string };
}) {
  return (
    <div className="space-y-3">
      {back && (
        <Link href={back.href} className="group inline-block text-sm text-muted-foreground transition-colors hover:text-foreground">
          <span aria-hidden className="inline-block transition-transform duration-150 ease-out motion-safe:group-hover:-translate-x-0.5">←</span> {back.label}
        </Link>
      )}
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <div className="min-w-0 space-y-1">
          <h1 className="font-heading text-title font-bold tracking-[-0.035em] text-balance break-words">{title}</h1>
          {description && <div className="text-sm break-words text-muted-foreground">{description}</div>}
        </div>
        {action}
      </div>
    </div>
  );
}

// A titled part of a page. `badge` sits next to the title, e.g. a CountBadge.
export function Section({ title, badge, className, children }: {
  title: string;
  badge?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section className={cn("space-y-4", className)}>
      <h2 className="flex items-center gap-2.5 font-heading text-section font-bold tracking-[-0.025em]">
        {title}
        {badge}
      </h2>
      {children}
    </section>
  );
}
