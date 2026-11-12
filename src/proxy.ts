import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE } from "@/lib/auth/constants";

// A quick, optimistic check: no session cookie means go to the login page.
// This is NOT the real security check. Every Server Action and page still calls
// requireUser() / requireRole(), which validate the session against the database.
export function proxy(request: NextRequest) {
  if (!request.cookies.has(SESSION_COOKIE)) {
    return NextResponse.redirect(new URL("/login", request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*", "/bookings/:path*", "/profile/:path*", "/admin/:path*", "/items/new"],
};
