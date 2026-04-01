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

  const pathname = request.nextUrl.pathname;

  // Desktop handoff: set cookie on /login?desktop_exchange_key_hash=... before OAuth / callback.
  // (Previously lived in middleware.ts; Next 16 uses proxy.ts only.)
  if (pathname === "/login") {
    const hash = request.nextUrl.searchParams.get("desktop_exchange_key_hash");
    if (hash) {
      response.cookies.set({
        name: "esi_desktop_exchange_key_hash",
        value: hash,
        path: "/",
        maxAge: 30 * 60,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
      });
    }
  }

  try {
    const supabase = createSupabaseMiddlewareClient(request, response);

    if (!supabase) return response;

    const {
      data: { user },
    } = await supabase.auth.getUser();

    const isLoggedIn = Boolean(user);

    const isLoginPage = pathname === "/login";
    const isAuthCallback = pathname.startsWith("/auth/");

    if (isAuthCallback) return response;

    if (isAppRoute(pathname) && !isLoggedIn) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("redirect", pathname);
      return NextResponse.redirect(loginUrl);
    }

    // Do NOT send desktop sign-in users to /dashboard — they must hit finalize first.
    if (isLoginPage && isLoggedIn) {
      const desktopHash = request.nextUrl.searchParams.get("desktop_exchange_key_hash");
      if (desktopHash) {
        const finalize = new URL("/api/desktop/auth/finalize", request.url);
        finalize.searchParams.set("exchange_key_hash", desktopHash);
        return NextResponse.redirect(finalize);
      }
      const after =
        request.nextUrl.searchParams.get("redirect")?.trim() ||
        request.nextUrl.searchParams.get("next")?.trim() ||
        "";
      const safe =
        after.startsWith("/") && !after.startsWith("//") ? after : "/dashboard";
      return NextResponse.redirect(new URL(safe, request.url));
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

