import { migrateVaultSessionCookies } from "@/lib/auth/vault-cookie-migration";
import { productLoginDestination } from "@/lib/auth/vault-entry";
import { isGenericHomePath } from "@/lib/doud-campus/opening";
import { automaticPathForCampusMember } from "@/lib/doud-campus/opening-session";
/**
 * Auth callback. Each public host finishes on the host the visitor signed in on.
 * Signup creates a profile; login requires an existing signed-up profile.
 *
 * Session cookies from the server PKCE exchange must be written onto the
 * redirect response. Next.js does not auto-propagate cookies().set onto
 * a later NextResponse.redirect(). The verifier lives in `f` (and a backup
 * cookie), not in a Safari tab cookie.
 */

import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import type { User } from "@supabase/supabase-js";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import {
  OAUTH_FLOW_COOKIE,
  encodeGoTrueSessionCookieParts,
  exchangePkceCode,
  isGoTruePublicConfigured,
  unsealOAuthFlow,
} from "@/lib/auth/gotrue-oauth-flow";
import { userFromAccessToken } from "@/lib/auth/gotrue-ticket";
import { DESKTOP_EXCHANGE_COOKIE } from "@/lib/desktop/exchange-cookie";
import { normalizeDesktopExchangeKeyHash } from "@/lib/desktop/exchange-key-hash";
import { ensureProfileForUser, getProfileByUserId } from "@/lib/db/profiles";
import {
  RETURNING_VISITOR_COOKIE,
  RETURNING_VISITOR_MAX_AGE,
} from "@/lib/auth/returning-visitor";
import {
  clearLoginNextCookie,
  readLoginNextCookie,
} from "@/lib/auth/login-next-cookie";
import {
  AUTH_INTENT_COOKIE,
  clearAuthIntentCookie,
  parseAuthIntent,
  type AuthIntent,
} from "@/lib/auth/auth-intent";
import { TERMS_ACCEPT_COOKIE } from "@/lib/auth/terms-accept-cookie";
import {
  clientIpFromRequest,
  clientUserAgentFromRequest,
  recordLegalAcceptance,
} from "@/lib/db/legal-acceptances";
import { PRIVACY_POLICY, TERMS_OF_SERVICE } from "@/lib/legal/legal-docs";
import { applyPendingIi1Handle } from "@/lib/auth/apply-ii1-handle";
import { readPendingIi1Handle } from "@/lib/auth/ii1-handle-cookie";
import {
  II1_HANDLE_COOKIE,
  II1_HANDLE_MAX_AGE,
  ii1AfterAuthPath,
  isIi1AuthNext,
  sanitizeIi1Handle,
} from "@/lib/auth/ii1-handle";
import { sanitizeIi1Next } from "@/lib/ii1/post-auth";
import { authReturnOrigin } from "@/lib/auth/canonical-web-origin";
import { isDoudDeployment } from "@/lib/config/doud-domain-env";
import { ensureDoudWaitlist } from "@/lib/doud-waitlist/membership";
import {
  DOUD_CAMPUS_LINK_COOKIE,
  doudCampusLinkCookieOptions,
  parseDoudCampusLinkId,
} from "@/lib/doud-campus/link-cookie";
import { DOUD_CAMPUS_PRICING_PATH, isDoudCampusPostAuthPath } from "@/lib/doud-campus/program";
import { linkDoudCampusGoogle } from "@/lib/db/doud-campus-signups";
import { withSupabaseCookieDomain, supabaseCookieOptionsForHost } from "@/lib/auth/supabase-cookie-options";

type CookieToSet = {
  name: string;
  value: string;
  options?: Parameters<NextResponse["cookies"]["set"]>[2];
};

function applyCookies(
  response: NextResponse,
  cookiesToSet: CookieToSet[],
  originHost?: string | null,
) {
  let host = originHost ?? null;
  if (!host) {
    const location = response.headers.get("location");
    if (location) {
      try {
        host = new URL(location).hostname;
      } catch {
        host = null;
      }
    }
  }
  for (const { name, value, options } of cookiesToSet) {
    response.cookies.set(
      name,
      value,
      withSupabaseCookieDomain(host, options) as Parameters<
        NextResponse["cookies"]["set"]
      >[2],
    );
  }
  return response;
}

function redirectWithReturning(
  origin: string,
  path: string,
  sessionCookies: CookieToSet[],
  handle?: string | null,
): NextResponse {
  const response = NextResponse.redirect(`${origin}${path}`);
  let host: string | null = null;
  try {
    host = new URL(origin).hostname;
  } catch {
    host = null;
  }
  applyCookies(response, sessionCookies, host);
  response.cookies.set(RETURNING_VISITOR_COOKIE, "1", {
    path: "/",
    maxAge: RETURNING_VISITOR_MAX_AGE,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
  });
  const remembered = sanitizeIi1Handle(handle);
  if (remembered) {
    response.cookies.set(II1_HANDLE_COOKIE, remembered, {
      path: "/",
      maxAge: II1_HANDLE_MAX_AGE,
      sameSite: "lax",
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
    });
  }
  response.cookies.delete(AUTH_INTENT_COOKIE);
  response.cookies.delete(TERMS_ACCEPT_COOKIE);
  response.cookies.delete(OAUTH_FLOW_COOKIE);
  response.cookies.set(DOUD_CAMPUS_LINK_COOKIE, "", doudCampusLinkCookieOptions(0));
  return response;
}

function redirectNoAccount(
  origin: string,
  ii1 = false,
  sessionCookies: CookieToSet[] = [],
): NextResponse {
  const path = ii1 ? "/welcome?tab=signup&error=no_account" : "/signup?error=no_account";
  const response = NextResponse.redirect(`${origin}${path}`);
  applyCookies(response, sessionCookies);
  response.cookies.delete(AUTH_INTENT_COOKIE);
  return response;
}

async function rejectLoginWithoutSignup(
  origin: string,
  user: User,
  ii1 = false,
): Promise<NextResponse> {
  const admin = createSupabaseServiceRoleClient();
  if (admin) {
    await admin.auth.admin.deleteUser(user.id).catch(() => undefined);
  }
  await clearLoginNextCookie();
  await clearAuthIntentCookie();
  return redirectNoAccount(origin, ii1, []);
}

async function GETImpl(request: Request) {
  const requestUrl = new URL(request.url);
  const origin = authReturnOrigin(request);
  const { searchParams } = requestUrl;
  const code = searchParams.get("code");
  const nextFromQuery = searchParams.get("next");
  const nextFromCookie = await readLoginNextCookie();
  let next = productLoginDestination(new URL(origin).hostname, nextFromQuery, nextFromCookie);
  const cookieStore = await cookies();

  // Prefer intent from callback URL (survives Google → auth.tryesi.com), then cookie.
  const intent: AuthIntent =
    parseAuthIntent(searchParams.get("intent")) ??
    parseAuthIntent(cookieStore.get(AUTH_INTENT_COOKIE)?.value) ??
    "login";

  function oauthFail(kind: "oauth_expired" | "auth") {
    const path = isIi1AuthNext(next)
      ? `/welcome?tab=signin&error=${kind}`
      : `/login?error=${kind}`;
    const failure = new URL(path, origin);
    failure.searchParams.set("next", next);
    const response = NextResponse.redirect(failure);
    response.cookies.delete(OAUTH_FLOW_COOKIE);
    return response;
  }

  if (code) {
    if (!isGoTruePublicConfigured()) {
      return oauthFail("auth");
    }

    const sealed =
      searchParams.get("f") || cookieStore.get(OAUTH_FLOW_COOKIE)?.value || null;
    const flow = unsealOAuthFlow(sealed);
    if (!flow) {
      return oauthFail("oauth_expired");
    }

    next = productLoginDestination(new URL(origin).hostname, flow.next, nextFromQuery, nextFromCookie);
    const resolvedIntent: AuthIntent = flow.intent || intent;

    let host: string | null = null;
    try {
      host = new URL(origin).hostname;
    } catch {
      host = null;
    }
    const cookieOpts = withSupabaseCookieDomain(
      host,
      supabaseCookieOptionsForHost(host),
    );

    try {
      const { session, error } = await exchangePkceCode(code, flow.verifier);
      if (!session) {
        console.error("[auth/callback] PKCE exchange failed", error);
        const expired =
          /flow.?state|oauth.?state|expired|verifier|pkce/i.test(error ?? "") ||
          /database error granting user/i.test(error ?? "");
        return oauthFail(expired ? "oauth_expired" : "auth");
      }

      const sessionCookies: CookieToSet[] = encodeGoTrueSessionCookieParts(session).map(
        ({ name, value }) => ({ name, value, options: cookieOpts }),
      );
      const user = session.user ?? userFromAccessToken(session.accessToken);

      {
        if (user) {
          const existingProfile = await getProfileByUserId(user.id).catch(() => null);

          if (resolvedIntent === "login") {
            // Esi: /login only works after /signup (profile exists). A leftover
            // GoTrue user with no profile is deleted. Doud creates the profile
            // on first login and continues.
            if (!existingProfile) {
              if (isDoudDeployment()) {
                await ensureProfileForUser(user).catch(() => undefined);
                await ensureDoudWaitlist(user).catch(() => undefined);
              } else {
                return rejectLoginWithoutSignup(
                  origin,
                  user,
                  isIi1AuthNext(next),
                );
              }
            }
          } else {
            // Must finish before redirect so /login can find this account.
            await ensureProfileForUser(user).catch(() => undefined);
            if (isDoudDeployment()) {
              await ensureDoudWaitlist(user).catch(() => undefined);
            }

            const termsCookie = cookieStore.get(TERMS_ACCEPT_COOKIE)?.value;
            if (termsCookie) {
              try {
                const parsed = JSON.parse(termsCookie) as {
                  terms?: string;
                  privacy?: string;
                };
                const ip = clientIpFromRequest(request);
                const userAgent = clientUserAgentFromRequest(request);
                await Promise.all([
                  recordLegalAcceptance({
                    userId: user.id,
                    email: user.email,
                    docSlug: TERMS_OF_SERVICE.slug,
                    docVersion: parsed.terms || TERMS_OF_SERVICE.version,
                    source: "signup",
                    ip,
                    userAgent,
                  }),
                  recordLegalAcceptance({
                    userId: user.id,
                    email: user.email,
                    docSlug: PRIVACY_POLICY.slug,
                    docVersion: parsed.privacy || PRIVACY_POLICY.version,
                    source: "signup",
                    ip,
                    userAgent,
                  }),
                ]);
              } catch {
                // Cookie malformed - skip; user can re-accept later at checkout.
              }
              cookieStore.delete(TERMS_ACCEPT_COOKIE);
            }
          }
        }

        const raw = cookieStore.get(DESKTOP_EXCHANGE_COOKIE)?.value ?? null;
        let desktopExchangeKeyHash: string | null = null;
        if (raw) {
          try {
            desktopExchangeKeyHash = decodeURIComponent(raw);
          } catch {
            desktopExchangeKeyHash = raw;
          }
        }

        let campusSignupId: string | null = null;
        if (user?.id && user.email) {
          campusSignupId = parseDoudCampusLinkId(cookieStore.get(DOUD_CAMPUS_LINK_COOKIE)?.value);
          if (campusSignupId) {
            await linkDoudCampusGoogle({
              signupId: campusSignupId,
              userId: user.id,
              googleEmail: user.email,
            }).catch((error) => {
              console.error(
                "[auth/callback] doud campus link",
                error instanceof Error ? error.message : error,
              );
            });
          }
        }

        if (desktopExchangeKeyHash) {
          cookieStore.delete(DESKTOP_EXCHANGE_COOKIE);
          // Connect page re-sets cookie and runs short cancel window before finalize.
          const normalized = normalizeDesktopExchangeKeyHash(desktopExchangeKeyHash);
          const response = NextResponse.redirect(
            `${origin}/desktop/connect?desktop_exchange_key_hash=${encodeURIComponent(normalized)}`,
          );
          response.cookies.set(DOUD_CAMPUS_LINK_COOKIE, "", doudCampusLinkCookieOptions(0));
          return applyCookies(response, sessionCookies);
        }

        await clearLoginNextCookie();
        await clearAuthIntentCookie();

        if (campusSignupId) {
          const remembered = user
            ? (await getProfileByUserId(user.id).catch(() => null))?.handle
            : null;
          return redirectWithReturning(origin, DOUD_CAMPUS_PRICING_PATH, sessionCookies, remembered);
        }

        if (isDoudDeployment()) {
          const remembered = user
            ? (await getProfileByUserId(user.id).catch(() => null))?.handle
            : null;
          return redirectWithReturning(origin, "/welcome", sessionCookies, remembered);
        }

        const pendingIi1 = await readPendingIi1Handle();
        const ii1Next = sanitizeIi1Next(next);
        const fromIi1 =
          isIi1AuthNext(next) ||
          isIi1AuthNext(ii1Next) ||
          Boolean(pendingIi1) ||
          next === "/welcome";
        if (user && fromIi1) {
          if (resolvedIntent === "signup") {
            await applyPendingIi1Handle(user.id).catch(() => null);
            const provider =
              user.app_metadata?.provider === "google" ||
              (user.identities ?? []).some((i) => i.provider === "google")
                ? "google"
                : "email";
            const { getRequestCountry } = await import("@/lib/geo/request-country");
            const country = getRequestCountry(request.headers);
            const { updateProfileForUser } = await import("@/lib/db/profiles");
            await updateProfileForUser(user.id, {
              signup_provider: provider,
              ...(country ? { country_code: country } : {}),
            }).catch(() => null);
          }
          const profile = await getProfileByUserId(user.id).catch(() => null);
          const complete = Boolean(profile?.onboarding_complete && profile.handle);
          return redirectWithReturning(
            origin,
            ii1AfterAuthPath({ onboardingComplete: complete, next: ii1Next }),
            sessionCookies,
            profile?.handle,
          );
        }

        let destination =
          resolvedIntent === "signup" &&
          (next === "/dashboard" ||
            next === "/workspace" ||
            next === "/welcome" ||
            next === "/choose-plan") &&
          !isDoudCampusPostAuthPath(next)
            ? "/choose-plan"
            : next;

        if (user && isGenericHomePath(destination)) {
          const automatic = await automaticPathForCampusMember(user.id);
          if (automatic) destination = automatic;
        }

        const remembered =
          user ? (await getProfileByUserId(user.id).catch(() => null))?.handle : null;
        return redirectWithReturning(origin, destination, sessionCookies, remembered);
      }
    } catch {
      return oauthFail("auth");
    }
  }

  return NextResponse.redirect(`${origin}/login?error=auth`);
}

export async function GET(request: Request) {
  const originalCookie = request.headers.get("cookie");
  const response = await GETImpl(request);
  const returnHost = new URL(authReturnOrigin(request)).hostname;
  return migrateVaultSessionCookies(response, returnHost, originalCookie);
}
