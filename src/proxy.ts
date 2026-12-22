import { NextResponse } from "next/server";
import { auth } from "@/auth";

/**
 * Route protection (Next.js 16 renamed middleware.ts to proxy.ts).
 * This is the first gate; every API route also re-checks the user in the database.
 *
 * - /dashboard/*  signed-in users only → otherwise /login?callbackUrl=…
 * - /admin/*      role ADMIN only      → signed-out: /login, others: /403
 * - /login, /signup  signed-in users go straight to their dashboard
 */
export default auth((req) => {
  const { pathname, search } = req.nextUrl;
  const user = req.auth?.user;

  if (pathname === "/login" || pathname === "/signup") {
    if (user) return NextResponse.redirect(new URL(user.role === "ADMIN" ? "/admin" : "/dashboard", req.url));
    return NextResponse.next();
  }

  if (!user) {
    const login = new URL("/login", req.url);
    login.searchParams.set("callbackUrl", pathname + search);
    return NextResponse.redirect(login);
  }

  if (pathname.startsWith("/admin") && user.role !== "ADMIN") {
    return NextResponse.rewrite(new URL("/403", req.url), { status: 403 });
  }

  return NextResponse.next();
});

export const config = {
  matcher: ["/dashboard/:path*", "/admin/:path*", "/login", "/signup"],
};
