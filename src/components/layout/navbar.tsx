import Link from "next/link";
import { logoutAction } from "@/app/(auth)/actions";
import { Button, buttonVariants } from "@/components/ui/button";
import { NavLinks, type NavLink } from "@/components/layout/nav-links";
import { getCurrentUser } from "@/lib/auth/session";

export async function Navbar() {
  const user = await getCurrentUser();

  // Which links this user gets is decided here, on the server, from the session.
  const links: NavLink[] = [{ href: "/items", label: "Browse" }];
  if (user?.role === "admin") {
    links.push({ href: "/admin", label: "Overview" }, { href: "/admin/verifications", label: "Verifications" });
  } else if (user) {
    links.push(
      { href: "/bookings", label: "My bookings" },
      { href: "/dashboard", label: "Dashboard" },
      { href: "/items/mine", label: "My listings" },
    );
    if (!user.isVerified) links.push({ href: "/profile/verify", label: "Verify account" });
  }

  return (
    <header className="sticky top-0 z-40 border-b bg-background">
      <nav className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-6">
          <Link href="/" className="shrink-0 font-heading text-xl font-semibold tracking-tight text-primary">
            Rentify
          </Link>
          {/* Scrolls sideways on a phone instead of pushing the page wider. */}
          <div className="min-w-0 overflow-x-auto">
            <NavLinks links={links} />
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-3">
          {user ? (
            <>
              <span className="hidden max-w-40 truncate text-sm text-muted-foreground md:inline">{user.fullName}</span>
              <form action={logoutAction}>
                <Button type="submit" variant="outline" size="sm">Log out</Button>
              </form>
            </>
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
