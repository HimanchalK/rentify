"use client";

import Link from "next/link";
import { Menu } from "@base-ui/react/menu";
import { logoutAction } from "@/app/(auth)/actions";
import type { NavLink } from "@/components/layout/nav-links";
import { Badge, CountBadge } from "@/components/ui/badge";

// "Aarav Sharma" -> "AS", "Admin" -> "A". Spreading a word splits it into whole
// characters, so a name that starts with an emoji or a non-Latin letter is not cut in half.
function initials(name: string): string {
  const words = name.trim().split(/\s+/);
  const picked = words.length > 1 ? [words[0], words[words.length - 1]] : [words[0]];
  return picked.map((word) => [...word][0] ?? "").join("").toUpperCase();
}

const itemClassName =
  "flex w-full cursor-pointer items-center justify-between gap-3 rounded-md px-3 py-2 text-sm outline-none select-none data-highlighted:bg-accent";

type Props = { name: string; email: string; isAdmin: boolean; isVerified: boolean; links: NavLink[] };

// The avatar in the navbar and the menu it opens. Base UI's Menu does the hard parts: arrow
// keys, Escape, closing on an outside click, and giving the focus back to the avatar.
export function UserMenu({ name, email, isAdmin, isVerified, links }: Props) {
  return (
    <Menu.Root modal={false}>
      <Menu.Trigger
        aria-label={`Account menu for ${name}`}
        className="flex size-9 cursor-pointer items-center justify-center rounded-full bg-brand/15 text-sm font-semibold text-brand ring-1 ring-brand/25 transition-[box-shadow,scale] duration-150 ease-out outline-none ring-inset hover:shadow-md focus-visible:ring-[3px] focus-visible:ring-ring motion-safe:active:scale-[0.94] data-popup-open:ring-2 data-popup-open:ring-brand"
      >
        {initials(name)}
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner align="end" sideOffset={8} className="z-50">
          {/* Grows out of the avatar; leaves a little faster than it arrives. */}
          <Menu.Popup className="w-64 max-w-[calc(100vw-2rem)] origin-(--transform-origin) rounded-xl border bg-popover p-1.5 text-popover-foreground shadow-xl shadow-black/10 transition-[scale,opacity] duration-200 ease-out outline-none data-ending-style:opacity-0 data-ending-style:duration-100 data-starting-style:opacity-0 motion-safe:data-ending-style:scale-[0.97] motion-safe:data-starting-style:scale-95">
            <div className="space-y-0.5 px-3 py-2">
              <div className="flex items-center gap-2">
                <p className="min-w-0 truncate text-sm font-medium" title={name}>{name}</p>
                {isAdmin ? <Badge>Admin</Badge> : isVerified && <Badge tone="brand">Verified</Badge>}
              </div>
              <p className="truncate text-xs text-muted-foreground" title={email}>{email}</p>
            </div>
            <Menu.Separator className="-mx-1.5 my-1.5 h-px bg-border" />
            {links.map((link) => (
              <Menu.LinkItem key={link.href} render={<Link href={link.href} />} closeOnClick className={itemClassName}>
                {link.label}
                <CountBadge count={link.count ?? 0} label={link.countLabel ?? "waiting"} />
              </Menu.LinkItem>
            ))}
            <Menu.Separator className="-mx-1.5 my-1.5 h-px bg-border" />
            {/* Stays open on click: closing would remove the form before it is submitted. */}
            <form action={logoutAction}>
              <Menu.Item nativeButton closeOnClick={false} render={<button type="submit" />} className={itemClassName}>
                Log out
              </Menu.Item>
            </form>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
