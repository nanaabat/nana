/**
 * Next.js Proxy (replaces deprecated middleware).
 * Refresh Supabase session and protect app routes.
 */

import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseMiddlewareClient } from "@/lib/db/middleware";
import {
  isSubscriptionStatusActive,
  shouldRequirePaidSubscription,
} from "@/lib/billing/require-subscription";
import type { SubscriptionStatus } from "@/types/billing";

const APP_ROUTES = [
  "/dashboard",
  "/studio",
  "/projects",
  "/activity",
  "/billing",
  "/settings",
  "/connect",
  "/get-ooo",
];
const SUBSCRIPTION_EXEMPT = ["/billing", "/get-ooo", "/connect"];
const SUBSCRIPTION_GATED = ["/studio", "/projects", "/activity"];

function isAppRoute(pathname: string): boolean {
  return (
    APP_ROUTES.some((r) => pathname === r || pathname.startsWith(`${r}/`)) ||
    pathname.startsWith("/projects/")
  );
}

function isSubscriptionGated(pathname: string): boolean {
  return (
    SUBSCRIPTION_GATED.some((r) => pathname === r || pathname.startsWith(`${r}/`)) ||
    pathname.startsWith("/projects/")
  );
}

function isSubscriptionExempt(pathname: string): boolean {
  return SUBSCRIPTION_EXEMPT.some(
    (r) => pathname === r || pathname.startsWith(`${r}/`)
  );
}

async function userHasActiveSubscription(
  supabase: NonNullable<ReturnType<typeof createSupabaseMiddlewareClient>>,
  userId: string
): Promise<boolean> {
  const { data, error } = await supabase
    .from("user_subscriptions")
    .select("status")
    .eq("user_id", userId)
    .maybeSingle();

  if (error || !data) return false;
  return isSubscriptionStatusActive((data.status as SubscriptionStatus) ?? "incomplete");
}

export async function proxy(request: NextRequest) {
  const response = NextResponse.next({ request });
  const pathname = request.nextUrl.pathname;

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
      loginUrl.searchParams.set("next", pathname);
      return NextResponse.redirect(loginUrl);
    }

    const requireSubscription = shouldRequirePaidSubscription();

    if (
      isLoggedIn &&
      requireSubscription &&
      isSubscriptionGated(pathname) &&
      !isSubscriptionExempt(pathname) &&
      user
    ) {
      const hasSub = await userHasActiveSubscription(supabase, user.id);
      if (!hasSub) {
        const checkoutUrl = new URL("/checkout", request.url);
        checkoutUrl.searchParams.set("upgrade", "pro");
        return NextResponse.redirect(checkoutUrl);
      }
    }

    if (isLoginPage && isLoggedIn && user) {
      const desktopHash = request.nextUrl.searchParams.get("desktop_exchange_key_hash");
      if (desktopHash) {
        const finalize = new URL("/api/desktop/auth/finalize", request.url);
        finalize.searchParams.set("exchange_key_hash", desktopHash);
        return NextResponse.redirect(finalize);
      }

      const next =
        request.nextUrl.searchParams.get("next") ??
        request.nextUrl.searchParams.get("redirect");
      if (next && next.startsWith("/")) {
        return NextResponse.redirect(new URL(next, request.url));
      }

      return NextResponse.redirect(new URL("/dashboard", request.url));
    }
  } catch {
    // Allow request to continue rather than 500.
  }

  return response;
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/studio",
    "/studio/:path*",
    "/projects/:path*",
    "/activity",
    "/billing",
    "/settings",
    "/connect",
    "/connect/:path*",
    "/get-ooo",
    "/login",
    "/auth/:path*",
  ],
};
