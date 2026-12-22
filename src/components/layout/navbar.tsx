import Link from "next/link";
import { UserMenu } from "@/components/layout/user-menu";
import { buttonVariants } from "@/components/ui/button";
import { NavLinks, type NavLink } from "@/components/layout/nav-links";
import { getAdminCounts } from "@/db/queries/admin";
import { countPendingForOwner } from "@/db/queries/bookings";
import { getCurrentUser } from "@/lib/auth/session";

export async function Navbar() {
  const user = await getCurrentUser();

  // Which links this user gets is decided here, on the server, from the session.
  const links: NavLink[] = [{ href: "/items", label: "Browse" }];
  if (user?.role === "admin") {
    const { pendingVerifications } = await getAdminCounts();
    links.push(
      { href: "/admin", label: "Overview" },
      { href: "/admin/verifications", label: "Verifications", count: pendingVerifications, countLabel: "waiting for review" },
    );
  } else if (user) {
    links.push(
      { href: "/bookings", label: "My bookings" },
      { href: "/dashboard", label: "Dashboard", count: await countPendingForOwner(user.id), countLabel: "waiting for you" },
      { href: "/items/mine", label: "My listings" },
    );
    if (!user.isVerified) links.push({ href: "/profile/verify", label: "Verify account" });
  }

  return (
    <header className="sticky top-0 z-40 border-b bg-background">
      <nav className="mx-auto flex w-full max-w-6xl flex-wrap items-center gap-x-6 px-4 sm:px-6 md:h-16 md:flex-nowrap">
        <Link href="/" className="flex h-14 shrink-0 items-center font-heading text-2xl font-extrabold tracking-[-0.04em] text-brand">
          Rentify
        </Link>
        {/* On a phone the links get their own row, which scrolls sideways if it has to. */}
        <div className="order-last -mx-3 min-w-0 basis-[calc(100%+1.5rem)] overflow-x-auto pb-2 md:order-none md:mx-0 md:basis-auto md:pb-0">
          <NavLinks links={links} />
        </div>
        <div className="ml-auto flex shrink-0 items-center gap-3">
          {user?.role !== "admin" && (
            <Link href="/items/new" className="hidden rounded-md px-3 py-2 text-sm font-semibold transition-colors hover:bg-accent lg:block">List an item</Link>
          )}
          {user ? (
            <UserMenu
              name={user.fullName}
              email={user.email}
              isAdmin={user.role === "admin"}
              isVerified={user.isVerified}
              // The user's own pages (not Browse), plus a shortcut for listing an item.
              links={[
                ...links.slice(1),
                ...(user.role === "user" && user.isVerified ? [{ href: "/items/new", label: "List an item" }] : []),
              ]}
            />
          ) : (
            <>
              <Link href="/login" className="rounded-md px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground">
                Log in
              </Link>
              <Link href="/register" className={buttonVariants({ size: "sm" })}>Sign up</Link>
            </>
          )}
        </div>
      </nav>
    </header>
  );
}
