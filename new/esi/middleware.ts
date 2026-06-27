import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import {
  prefersLightFromClientHint,
  resolveLandingThemeFromInputs,
  THEME_COOKIE,
} from "@/lib/theme/resolve-server-landing-theme";

export function middleware(request: NextRequest) {
  const host = request.nextUrl.hostname;
  const pathname = request.nextUrl.pathname;
  const forced = request.nextUrl.searchParams.get("esi-theme");
  const cookieTheme = request.cookies.get(THEME_COOKIE)?.value ?? null;
  const hint = request.headers.get("sec-ch-prefers-color-scheme");

  const theme = resolveLandingThemeFromInputs({
    pathname,
    host,
    forcedTheme: forced,
    cookieTheme,
    prefersLight: prefersLightFromClientHint(hint),
  });

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-esi-theme", theme);

  const response = NextResponse.next({
    request: { headers: requestHeaders },
  });

  response.cookies.set(THEME_COOKIE, theme, {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
  });

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
