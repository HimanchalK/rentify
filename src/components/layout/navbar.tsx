import Link from "next/link";
import { logoutAction } from "@/app/(auth)/actions";
import { Button } from "@/components/ui/button";
import { getCurrentUser } from "@/lib/auth/session";

export async function Navbar() {
  const user = await getCurrentUser();

  return (
    <header className="border-b">
      <nav className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between px-4">
        <Link href="/" className="font-heading text-lg font-semibold">
          Rentify
        </Link>
        <div className="flex items-center gap-3">
          {user ? (
            <>
              <span className="text-sm text-muted-foreground">{user.fullName}</span>
              <form action={logoutAction}>
                <Button type="submit" variant="outline" size="sm">Log out</Button>
              </form>
            </>
          ) : (
            <>
              <Link href="/login" className="text-sm hover:underline">Log in</Link>
              <Link href="/register" className="text-sm hover:underline">Sign up</Link>
            </>
          )}
        </div>
      </nav>
    </header>
  );
}
