/**
 * Next.js Proxy (replaces deprecated middleware).
 * Refresh Supabase session and protect app routes.
 *
 * Docs: https://nextjs.org/docs/app/getting-started/proxy
 */

import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseMiddlewareClient } from "@/lib/db/middleware";

const APP_ROUTES = ["/dashboard", "/projects", "/activity", "/billing", "/settings"];

function isAppRoute(pathname: string): boolean {
  return (
    APP_ROUTES.some((r) => pathname === r || pathname.startsWith(`${r}/`)) ||
    pathname.startsWith("/projects/")
  );
}

export async function proxy(request: NextRequest) {
  const response = NextResponse.next({ request });

  try {
    const supabase = createSupabaseMiddlewareClient(request, response);

    if (!supabase) return response;

    const {
      data: { user },
    } = await supabase.auth.getUser();

    const isLoggedIn = Boolean(user);
    const pathname = request.nextUrl.pathname;

    const isLoginPage = pathname === "/login";
    const isAuthCallback = pathname.startsWith("/auth/");

    if (isAuthCallback) return response;

    if (isAppRoute(pathname) && !isLoggedIn) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("redirect", pathname);
      return NextResponse.redirect(loginUrl);
    }

    if (isLoginPage && isLoggedIn) {
      return NextResponse.redirect(new URL("/dashboard", request.url));
    }
  } catch {
    // If anything fails, allow request to continue rather than 500.
  }

  return response;
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/projects/:path*",
    "/activity",
    "/billing",
    "/settings",
    "/login",
    "/auth/:path*",
  ],
};

