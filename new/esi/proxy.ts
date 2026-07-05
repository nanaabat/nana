/**
 * Next.js Proxy (replaces deprecated middleware).
 * Refresh Supabase session, protect app routes, and resolve landing theme.
 */

import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseMiddlewareClient } from "@/lib/db/middleware";
import {
  hasSupabaseAuthCookies,
  withSupabaseTimeout,
} from "@/lib/db/supabase-timeout";
import {
  prefersLightFromClientHint,
  resolveLandingThemeFromInputs,
  THEME_COOKIE,
} from "@/lib/theme/resolve-server-landing-theme";
import { authEntryPath } from "@/lib/auth/auth-entry";
import {
  isReturningVisitor,
  RETURNING_VISITOR_COOKIE,
} from "@/lib/auth/returning-visitor";

const APP_ROUTES = [
  "/dashboard",
  "/studio",
  "/projects",
  "/activity",
  "/billing",
  "/settings",
  "/admin",
  "/beta-lounge",
  "/team-chat",
  "/connect",
  "/get-ooo",
  "/echo",
];

function isAppRoute(pathname: string): boolean {
  return (
    APP_ROUTES.some((r) => pathname === r || pathname.startsWith(`${r}/`)) ||
    pathname.startsWith("/projects/")
  );
}

function applyEsiTheme(
  request: NextRequest,
  requestHeaders: Headers,
  response: NextResponse,
) {
  const theme = resolveLandingThemeFromInputs({
    pathname: request.nextUrl.pathname,
    host: request.nextUrl.hostname,
    forcedTheme: request.nextUrl.searchParams.get("esi-theme"),
    cookieTheme: request.cookies.get(THEME_COOKIE)?.value ?? null,
    prefersLight: prefersLightFromClientHint(
      request.headers.get("sec-ch-prefers-color-scheme"),
    ),
  });

  requestHeaders.set("x-esi-theme", theme);
  response.cookies.set(THEME_COOKIE, theme, {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
  });
}

export async function proxy(request: NextRequest) {
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-pathname", request.nextUrl.pathname);

  const response = NextResponse.next({
    request: { headers: requestHeaders },
  });

  applyEsiTheme(request, requestHeaders, response);

  const pathname = request.nextUrl.pathname;

  if (pathname === "/login" || pathname === "/signup") {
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

    const isLoginPage = pathname === "/login";
    const isSignupPage = pathname === "/signup";
    const isWelcomePage = pathname === "/welcome";
    const isAuthCallback = pathname.startsWith("/auth/");

    if (isAuthCallback) return response;

    const mightHaveSession = hasSupabaseAuthCookies(request.cookies.getAll());

    if (!mightHaveSession) {
      if (isWelcomePage) {
        const signupUrl = new URL("/signup", request.url);
        signupUrl.searchParams.set("next", "/welcome");
        return NextResponse.redirect(signupUrl);
      }

      if (isAppRoute(pathname)) {
        const returning = isReturningVisitor(
          request.cookies.get(RETURNING_VISITOR_COOKIE)?.value,
        );
        const authPath = authEntryPath(pathname, returning);
        return NextResponse.redirect(new URL(authPath, request.url));
      }

      return response;
    }

    const {
      data: { user },
    } = await withSupabaseTimeout("proxy.getUser", supabase.auth.getUser());

    const isLoggedIn = Boolean(user);

    if (isWelcomePage && !isLoggedIn) {
      const signupUrl = new URL("/signup", request.url);
      signupUrl.searchParams.set("next", "/welcome");
      return NextResponse.redirect(signupUrl);
    }

    if (isAppRoute(pathname) && !isLoggedIn) {
      const returning = isReturningVisitor(
        request.cookies.get(RETURNING_VISITOR_COOKIE)?.value
      );
      const authPath = authEntryPath(pathname, returning);
      return NextResponse.redirect(new URL(authPath, request.url));
    }

    if ((isLoginPage || isSignupPage) && isLoggedIn) {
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
    "/",
    "/join/:path*",
    "/changelog",
    "/time-travel",
    "/dashboard/:path*",
    "/studio",
    "/studio/:path*",
    "/projects/:path*",
    "/activity",
    "/billing",
    "/settings",
    "/admin",
    "/beta-lounge",
    "/team-chat",
    "/connect",
    "/connect/:path*",
    "/get-ooo",
    "/echo",
    "/login",
    "/signup",
    "/begin",
    "/welcome",
    "/explore",
    "/u/:path*",
    "/auth/:path*",
  ],
};
