import { productLoginDestination } from "@/lib/auth/vault-entry";
import { isDoudServing } from "@/lib/config/doud-domain-env";
import { doudAppGatePath, doudRetiredRedirectPath, esiRetiredRedirectPath } from "@/lib/doud-waitlist/rules";
import { migrateVaultSessionCookies } from "@/lib/auth/vault-cookie-migration";
/**
 * Next.js Proxy (replaces deprecated middleware).
 * Refresh Supabase session, protect app routes, block AI scrapers, and resolve landing theme.
 */

import { NextResponse, type NextRequest } from "next/server";
import { hasSupabaseAuthCookies } from "@/lib/db/supabase-timeout";
import {
  localTicketMeansSignedIn,
  trustLocalCookieSession,
} from "@/lib/auth/gotrue-ticket";
import { isSupabaseConfigured } from "@/lib/auth/supabase-config";
import {
  prefersLightFromClientHint,
  resolveLandingThemeFromInputs,
  savedThemeFromCookies,
  themeCookieForHost,
} from "@/lib/theme/resolve-server-landing-theme";
import {
  ESI_BETA_PREVIEW_HOST,
  doudExperienceRedirectUrl,
  isDoudMarketingHost,
  isNanaAbaTurksonHost,
  isVaultProductHost,
  marketingApexRedirectUrl,
  nanaAbaTurksonOnlyPageUrl,
  nanaAbaTurksonWwwRedirectUrl,
} from "@/lib/config/public-hosts";
import {
  ANALYTICS_VISITOR_COOKIE,
  SITE_DATA_COOKIE,
  siteDataAnalyticsAllowed,
} from "@/lib/cookies/site-data-choice";
import {
  doudWellKnownIconPath,
  resolveDoudFaviconTheme,
} from "@/lib/seo/host-tab-icons";
import { isIi1FrontDoor, ii1FrontDoorDestination } from "@/lib/auth/ii1-entry";
import { isOgAdminEmailEdge } from "@/lib/auth/admin-edge";
import { authEntryPath } from "@/lib/auth/auth-entry";
import {
  isReturningVisitor,
  RETURNING_VISITOR_COOKIE,
} from "@/lib/auth/returning-visitor";
import {
  isAiTrainingCrawler,
  isBlockedProductSourcePath,
  isHarvestableClientSourcePath,
  isNonProductionIndexHost,
  pathNeedsNoIndex,
} from "@/lib/security/ai-crawlers";
import {
  isSupabaseAuthErrorRedirect,
  loginErrorFromSupabaseAuth,
  readSupabaseAuthErrorParams,
} from "@/lib/auth/oauth-error";
import {
  attachRefreshedGoTrueSession,
} from "@/lib/auth/gotrue-web-refresh";
import { vaultAnonHomeRewritePath } from "@/lib/auth/marketing-public-paths";

const APP_ROUTES = [
  "/workspace",
  "/dashboard",
  "/studio",
  "/projects",
  "/activity",
  "/account",
  "/billing",
  "/settings",
  "/admin",
  "/finance",
  "/q8n4x2",
  "/beta-lounge",
  "/beta-hub",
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

const BETA_PUBLIC_PATHS = [
  "/",
  "/login",
  "/signup",
  "/begin",
  "/admin-preview-denied",
  "/api/",
  "/_next/",
  "/favicon",
];

function isBetaPublicPath(pathname: string): boolean {
  return BETA_PUBLIC_PATHS.some(
    (p) => pathname === p || pathname.startsWith(p),
  );
}

function applyCrawlHeaders(request: NextRequest, response: NextResponse) {
  const pathname = request.nextUrl.pathname;
  const host = request.nextUrl.hostname;
  if (isNonProductionIndexHost(host) || pathNeedsNoIndex(pathname)) {
    response.headers.set(
      "X-Robots-Tag",
      "noindex, nofollow, noarchive, nosnippet, noai, noimageai",
    );
  }
}

function copyResponseCookies(from: NextResponse, to: NextResponse) {
  from.cookies.getAll().forEach((cookie) => {
    to.cookies.set(cookie);
  });
}

function landingThemeForRequest(request: NextRequest) {
  const host = request.nextUrl.hostname;
  const doud = isDoudMarketingHost(host);
  const forced = doud
    ? request.nextUrl.searchParams.get("doud-theme") || request.nextUrl.searchParams.get("esi-theme")
    : request.nextUrl.searchParams.get("esi-theme");
  return resolveLandingThemeFromInputs({
    pathname: request.nextUrl.pathname,
    host,
    forcedTheme: forced,
    cookieTheme: savedThemeFromCookies(host, (name) => request.cookies.get(name)?.value ?? null),
    prefersLight: prefersLightFromClientHint(
      request.headers.get("sec-ch-prefers-color-scheme"),
    ),
  });
}

function rememberLandingTheme(response: NextResponse, theme: string, host: string) {
  response.cookies.set(themeCookieForHost(host), theme, {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
  });
}

function stripAnalyticsVisitorUntilAccept(request: NextRequest, response: NextResponse) {
  const host = request.nextUrl.hostname;
  if (siteDataAnalyticsAllowed(host, request.cookies.get(SITE_DATA_COOKIE)?.value)) {
    return response;
  }
  if (!request.cookies.has(ANALYTICS_VISITOR_COOKIE)) return response;
  response.cookies.set(ANALYTICS_VISITOR_COOKIE, "", {
    path: "/",
    maxAge: 0,
    sameSite: "lax",
    httpOnly: true,
    secure: request.nextUrl.protocol === "https:",
  });
  return response;
}

async function proxyImpl(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  const ua = request.headers.get("user-agent");
  const host = request.nextUrl.hostname.toLowerCase();

  // wedoudin.com must not answer /favicon.ico with the shared ESI file.
  // The personal archive uses its own mark. Other hosts keep the ESI file.
  // This runs before the personal-page redirect so /favicon.ico is not sent to /.
  if (pathname === "/favicon.ico" || pathname === "/favicon.svg" || pathname === "/apple-touch-icon.png") {
    if ((pathname === "/favicon.ico" || pathname === "/favicon.svg") && isNanaAbaTurksonHost(host)) {
      return NextResponse.rewrite(new URL("/nana-archive-mark.svg", request.url));
    }
    const asset = doudWellKnownIconPath(
      host,
      resolveDoudFaviconTheme(
        savedThemeFromCookies(host, (name) => request.cookies.get(name)?.value ?? null),
        prefersLightFromClientHint(request.headers.get("sec-ch-prefers-color-scheme")),
      ),
    );
    if (asset) return NextResponse.rewrite(new URL(asset, request.url));
    return NextResponse.next();
  }

  // wedoudin.com must not install the ESI manifest. ii, vault, and legacy keep theirs.
  if (pathname === "/site.webmanifest" && isDoudMarketingHost(host)) {
    return NextResponse.rewrite(new URL("/doud.webmanifest", request.url));
  }

  // nanaabaturkson.com is one page. www 308s to the apex.
  // Every other path on the apex 308s home. This host does not sign in.
  const personalWww = nanaAbaTurksonWwwRedirectUrl(request.nextUrl);
  if (personalWww) {
    return NextResponse.redirect(personalWww, 308);
  }
  const personalPage = nanaAbaTurksonOnlyPageUrl(request.nextUrl);
  if (personalPage) {
    return NextResponse.redirect(personalPage, 308);
  }
  if (isNanaAbaTurksonHost(host)) {
    return NextResponse.next();
  }

  // Doud pages on the ESI host open on wedoudin.com. tryesi.com still 308s to esixvv.com.
  const doudExperience = doudExperienceRedirectUrl(request.nextUrl);
  if (doudExperience) {
    return NextResponse.redirect(doudExperience, 308);
  }

  // ESI apex is esixvv.com. tryesi.com, www.tryesi.com, and www.esixvv.com 308 there.
  // vault, ii, and legacy are different hosts and are not redirected.
  const marketingApex = marketingApexRedirectUrl(request.nextUrl);
  if (marketingApex) {
    return NextResponse.redirect(marketingApex, 308);
  }

  // These used to live in next.config and fired on Doud too.
  // Esi still sends the old marketing paths home or to the email list.
  // Doud keeps /welcome (status) and /explore (approved people).
  const retired = isDoudServing(host)
    ? doudRetiredRedirectPath(pathname)
    : esiRetiredRedirectPath(pathname);
  if (retired) {
    const url = request.nextUrl.clone();
    url.pathname = retired;
    return NextResponse.redirect(url);
  }

  // GoTrue failure redirects land on Site URL with raw ?error_code=…
  // Send users to login with a clean, recoverable message instead.
  if (pathname === "/" || pathname === "/login" || pathname === "/signup") {
    const authErr = readSupabaseAuthErrorParams(request.nextUrl.searchParams);
    if (isSupabaseAuthErrorRedirect(authErr)) {
      const login = new URL("/login", request.url);
      login.searchParams.set("error", loginErrorFromSupabaseAuth(authErr));
      return NextResponse.redirect(login);
    }
  }

  // Block AI training / aggressive scrapers before any app work.
  if (isAiTrainingCrawler(ua)) {
    return new NextResponse("Crawling disallowed", {
      status: 403,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "X-Robots-Tag": "noindex, nofollow, noai, noimageai",
        "Cache-Control": "public, max-age=3600",
      },
    });
  }

  // Hide generative prompts / job JSON from public URL space.
  if (isBlockedProductSourcePath(pathname) || isHarvestableClientSourcePath(pathname)) {
    return new NextResponse("Not found", {
      status: 404,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "X-Robots-Tag": "noindex, nofollow, noai, noimageai",
        "Cache-Control": "private, no-store",
      },
    });
  }

  // vault.tryesi.com phone home. Guests, and /projects without a session, stay on the public vault index.
  if (isVaultProductHost(host)) {
    const bare = pathname.replace(/\/+$/, "") || "/";
    if (bare === "/" || bare === "/projects") {
      let ticket = await trustLocalCookieSession(request.cookies.getAll());
      const signedIn = localTicketMeansSignedIn(ticket);
      if (!signedIn || bare === "/") {
        const jar = NextResponse.next();
        ticket = await attachRefreshedGoTrueSession(request, jar, ticket);
        if (!localTicketMeansSignedIn(ticket)) {
          const publicPreview = request.nextUrl.clone();
          publicPreview.pathname = vaultAnonHomeRewritePath();
          publicPreview.search = "";
          const previewHeaders = new Headers(request.headers);
          previewHeaders.set("x-pathname", publicPreview.pathname);
          previewHeaders.set("x-esi-next", publicPreview.pathname);
          const response = NextResponse.rewrite(publicPreview, {
            request: { headers: previewHeaders },
          });
          copyResponseCookies(jar, response);
          return response;
        }
        if (bare === "/") {
          const vaultHome = request.nextUrl.clone();
          vaultHome.pathname = "/projects";
          vaultHome.searchParams.set("tab", "verse");
          const vaultHeaders = new Headers(request.headers);
          vaultHeaders.set("x-pathname", "/projects");
          vaultHeaders.set("x-esi-next", `/projects${vaultHome.search}`);
          const response = NextResponse.rewrite(vaultHome, { request: { headers: vaultHeaders } });
          copyResponseCookies(jar, response);
          return response;
        }
        // Refresh recovered a session on /projects. Keep those cookies and do not rotate again.
        const continuedHeaders = new Headers(request.headers);
        continuedHeaders.set("x-pathname", "/projects");
        continuedHeaders.set("x-esi-next", `/projects${request.nextUrl.search}`);
        const continued = NextResponse.next({ request: { headers: continuedHeaders } });
        copyResponseCookies(jar, continued);
        return continued;
      }
    }
  }

  // ii.tryesi.com / /ii.i / /II.I: welcome unless this browser is signed in.
  if (isIi1FrontDoor(request.nextUrl.hostname, pathname)) {
    const ii1 = request.nextUrl.clone();
    ii1.search = "";
    let ticket = await trustLocalCookieSession(request.cookies.getAll());
    const jar = NextResponse.next();
    ticket = await attachRefreshedGoTrueSession(request, jar, ticket);
    ii1.pathname = ii1FrontDoorDestination(localTicketMeansSignedIn(ticket));
    const response = NextResponse.rewrite(ii1, { request: { headers: new Headers(request.headers) } });
    copyResponseCookies(jar, response);
    return response;
  }

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-pathname", pathname);
  const pathWithSearch =
    request.nextUrl.search && request.nextUrl.search !== "?"
      ? `${pathname}${request.nextUrl.search}`
      : pathname;
  requestHeaders.set("x-esi-next", pathWithSearch);
  const theme = landingThemeForRequest(request);
  requestHeaders.set("x-esi-theme", theme);

  let response = NextResponse.next({
    request: { headers: requestHeaders },
  });

  rememberLandingTheme(response, theme, host);
  applyCrawlHeaders(request, response);

  const isAdminBetaHost = host === ESI_BETA_PREVIEW_HOST;

  if (isAdminBetaHost && !isBetaPublicPath(pathname) && !pathname.startsWith("/auth/")) {
    try {
      const ticket = await trustLocalCookieSession(request.cookies.getAll());
      const email = ticket.user?.email;
      if (localTicketMeansSignedIn(ticket) && email && isOgAdminEmailEdge(email)) {
        // allowed
      } else if (localTicketMeansSignedIn(ticket)) {
        return NextResponse.redirect(new URL("/admin-preview-denied", request.url));
      } else if (!pathname.startsWith("/login") && !pathname.startsWith("/signup")) {
        const login = new URL("/login", request.url);
        login.searchParams.set("next", pathWithSearch);
        return NextResponse.redirect(login);
      }
    } catch {
      // Fail closed on auth errors for the beta-preview host.
      if (!pathname.startsWith("/login") && !pathname.startsWith("/signup")) {
        const login = new URL("/login", request.url);
        login.searchParams.set("next", pathWithSearch);
        return NextResponse.redirect(login);
      }
    }
  }

  if (
    pathname === "/login" ||
    pathname === "/signup" ||
    pathname === "/desktop/connect" ||
    pathname === "/login/desktop-link"
  ) {
    const hash =
      request.nextUrl.searchParams.get("desktop_exchange_key_hash") ||
      request.nextUrl.searchParams.get("exchange_key_hash");
    if (hash && /^[a-fA-F0-9]{64}$/.test(hash.trim())) {
      const normalized = hash.trim().toLowerCase();
      try {
        const { hasPendingDesktopExchange } = await import("@/lib/desktop/pending-exchange");
        if (await hasPendingDesktopExchange(normalized)) {
          const {
            DESKTOP_EXCHANGE_COOKIE,
            desktopExchangeCookieOptions,
            isDesktopExchangeCookieSecure,
          } = await import("@/lib/desktop/exchange-cookie");
          response.cookies.set({
            name: DESKTOP_EXCHANGE_COOKIE,
            value: normalized,
            ...desktopExchangeCookieOptions(isDesktopExchangeCookieSecure(request.url)),
          });
        }
      } catch {
        // Do not set cookie if pending check fails (e.g. missing desktop_auth_requests table).
      }
    }
  }

  try {
    if (!isSupabaseConfigured()) return response;

    const isLoginPage = pathname === "/login";
    const isSignupPage = pathname === "/signup";
    const isWelcomePage = pathname === "/welcome";
    const isChoosePlanPage = pathname === "/choose-plan";
    const isAuthCallback = pathname.startsWith("/auth/");
    const isWelcomePreview =
      process.env.NODE_ENV === "development" &&
      isWelcomePage &&
      request.nextUrl.searchParams.get("preview") === "1";

    if (isAuthCallback) return response;

    const mightHaveSession = hasSupabaseAuthCookies(request.cookies.getAll());

    if (!mightHaveSession) {
      if (isChoosePlanPage && !isWelcomePreview) {
        const signupUrl = new URL("/signup", request.url);
        signupUrl.searchParams.set("next", "/choose-plan");
        const signupRedirect = NextResponse.redirect(signupUrl);
        copyResponseCookies(response, signupRedirect);
        return signupRedirect;
      }

      if (isAppRoute(pathname)) {
        const returning = isReturningVisitor(
          request.cookies.get(RETURNING_VISITOR_COOKIE)?.value,
        );
        const authPath = authEntryPath(pathWithSearch, returning);
        const authRedirect = NextResponse.redirect(new URL(authPath, request.url));
        copyResponseCookies(response, authRedirect);
        return authRedirect;
      }

      if (isDoudServing(host) && doudAppGatePath(pathname)) {
        const waitlist = NextResponse.redirect(new URL("/waitlist", request.url));
        copyResponseCookies(response, waitlist);
        return waitlist;
      }

      return response;
    }

    let ticket = await trustLocalCookieSession(request.cookies.getAll());
    ticket = await attachRefreshedGoTrueSession(request, response, ticket);
    if (request.headers.get("cookie") !== requestHeaders.get("cookie")) {
      requestHeaders.set("cookie", request.headers.get("cookie") ?? "");
      const renewed = NextResponse.next({ request: { headers: requestHeaders } });
      copyResponseCookies(response, renewed);
      applyCrawlHeaders(request, renewed);
      response = renewed;
    }
    const isLoggedIn = localTicketMeansSignedIn(ticket);

    if (isChoosePlanPage && !isLoggedIn && !isWelcomePreview) {
      const signupUrl = new URL("/signup", request.url);
      signupUrl.searchParams.set("next", "/choose-plan");
      const signupRedirect = NextResponse.redirect(signupUrl);
      copyResponseCookies(response, signupRedirect);
      return signupRedirect;
    }

    if (isDoudServing(host) && doudAppGatePath(pathname)) {
      if (!isLoggedIn || !ticket.user?.id) {
        const waitlist = NextResponse.redirect(new URL("/waitlist", request.url));
        copyResponseCookies(response, waitlist);
        return waitlist;
      }
      const { readDoudWaitlistStatus } = await import("@/lib/doud-waitlist/membership");
      const status = await readDoudWaitlistStatus(ticket.user.id).catch(() => "unknown" as const);
      if (status !== "approved" && status !== "unknown") {
        const statusPage = NextResponse.redirect(new URL("/welcome", request.url));
        copyResponseCookies(response, statusPage);
        return statusPage;
      }
    }

    if (isAppRoute(pathname) && !isLoggedIn) {
      if (ticket.reason === "malformed") return response;
      const returning = isReturningVisitor(
        request.cookies.get(RETURNING_VISITOR_COOKIE)?.value
      );
      const authPath = authEntryPath(pathWithSearch, returning);
      const authRedirect = NextResponse.redirect(new URL(authPath, request.url));
      copyResponseCookies(response, authRedirect);
      return authRedirect;
    }

    if ((isLoginPage || isSignupPage) && isLoggedIn) {
      const desktopHash = request.nextUrl.searchParams.get("desktop_exchange_key_hash");
      if (desktopHash) {
        // Connect page sets cookie + short cancel window before finalize (not silent).
        const link = new URL("/desktop/connect", request.url);
        link.searchParams.set("desktop_exchange_key_hash", desktopHash.trim().toLowerCase());
        const desktopRedirect = NextResponse.redirect(link);
        copyResponseCookies(response, desktopRedirect);
        return desktopRedirect;
      }
      if (isDoudServing(host)) {
        const destination = NextResponse.redirect(new URL("/welcome", request.url));
        copyResponseCookies(response, destination);
        return destination;
      }
      const after =
        request.nextUrl.searchParams.get("redirect")?.trim() ||
        request.nextUrl.searchParams.get("next")?.trim() ||
        "";
      const safe =
        productLoginDestination(host, after);
      const destination = NextResponse.redirect(new URL(safe, request.url));
      copyResponseCookies(response, destination);
      return destination;
    }
  } catch {
    // Soft-fail when cookies exist: idle / auth blip is not logout.
    // Still fail closed for app routes only when there is no session cookie at all.
    const mightHaveSession = hasSupabaseAuthCookies(request.cookies.getAll());
    if (
      !mightHaveSession &&
      isAppRoute(pathname) &&
      !pathname.startsWith("/login") &&
      !pathname.startsWith("/signup")
    ) {
      const returning = isReturningVisitor(
        request.cookies.get(RETURNING_VISITOR_COOKIE)?.value,
      );
      const authPath = authEntryPath(pathWithSearch, returning);
      const authRedirect = NextResponse.redirect(new URL(authPath, request.url));
      copyResponseCookies(response, authRedirect);
      return authRedirect;
    }
  }

  return response;
}

export const config = {
  matcher: [
    /*
     * Favicon paths are host-routed. The rest skips Next static assets and images.
     * Needed so AI crawler blocks + product source 404s apply outside the old app-only list.
     */
    "/favicon.ico",
    "/favicon.svg",
    "/apple-touch-icon.png",
    "/site.webmanifest",
    "/((?!_next/static|_next/image|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|mp4|woff2)$).*)",
  ],
};

export async function proxy(request: NextRequest) {
  const originalCookie = request.headers.get("cookie");
  const response = stripAnalyticsVisitorUntilAccept(request, await proxyImpl(request));
  return migrateVaultSessionCookies(response, new URL(request.url).hostname, originalCookie);
}
