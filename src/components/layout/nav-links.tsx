"use client";

import Link from "next/link";
import { CountBadge } from "@/components/ui/badge";
import { usePathname } from "next/navigation";

// `count` is how many things are waiting there; `countLabel` says what they are.
export type NavLink = { href: string; label: string; count?: number; countLabel?: string };

// The only client part of the navbar: it needs the current URL to mark the active link.
// The server navbar decides which links this user gets and passes them in.
export function NavLinks({ links }: { links: NavLink[] }) {
  const pathname = usePathname();

  // The longest matching href wins, so /items/mine marks "My listings", not "Browse".
  const active = links
    .filter((l) => pathname === l.href || pathname.startsWith(`${l.href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;

  return (
    <ul className="flex items-center gap-1">
      {links.map((link) => (
        <li key={link.href}>
          <Link
            href={link.href}
            aria-current={link.href === active ? "page" : undefined}
            className="flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium whitespace-nowrap text-muted-foreground transition-colors hover:bg-accent hover:text-foreground aria-[current=page]:text-foreground aria-[current=page]:bg-accent"
          >
            {link.label}
            <CountBadge count={link.count ?? 0} label={link.countLabel ?? "waiting"} />
          </Link>
        </li>
      ))}
    </ul>
  );
}
