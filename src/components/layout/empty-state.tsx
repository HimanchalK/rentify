import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

// What a list shows when it has nothing in it: a dashed box instead of a lone grey line.
// `compact` is for small sections inside a page (dashboard lists, reviews).
export function EmptyState({
  title,
  children,
  action,
  compact = false,
}: {
  title?: string;
  children: React.ReactNode;
  action?: { href: string; label: string };
  compact?: boolean;
}) {
  return (
    <div className={`rounded-lg border border-dashed text-center ${compact ? "px-4 py-6" : "px-6 py-12"}`}>
      {title && <p className="font-medium">{title}</p>}
      <p className={`text-sm text-muted-foreground ${title ? "mt-1" : ""}`}>{children}</p>
      {action && (
        <Link href={action.href} className={`${buttonVariants({ variant: "outline", size: "sm" })} mt-4`}>
          {action.label}
        </Link>
      )}
    </div>
  );
}
