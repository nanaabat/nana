/**
 * Auth callback for tryesi.com / ii.tryesi.com (and previews).
 * Signup creates a profile; login requires an existing signed-up profile.
 *
 * Session cookies from exchangeCodeForSession must be written onto the
 * redirect response. Next.js does not auto-propagate cookies().set onto
 * a later NextResponse.redirect().
 */

import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import type { User } from "@supabase/supabase-js";
import { env } from "@/config/env";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { withSupabaseTimeout } from "@/lib/db/supabase-timeout";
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
  resolveLoginDestination,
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
import { canonicalWebOrigin } from "@/lib/auth/canonical-web-origin";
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
  supabase: ReturnType<typeof createServerClient>,
  user: User,
  sessionCookies: CookieToSet[],
  ii1 = false,
): Promise<NextResponse> {
  const admin = createSupabaseServiceRoleClient();
  if (admin) {
    await admin.auth.admin.deleteUser(user.id).catch(() => undefined);
  }
  await supabase.auth.signOut().catch(() => undefined);
  await clearLoginNextCookie();
  await clearAuthIntentCookie();
  return redirectNoAccount(origin, ii1, sessionCookies);
}

export async function GET(request: Request) {
  const requestUrl = new URL(request.url);
  const origin = canonicalWebOrigin(requestUrl.origin);
  const { searchParams } = requestUrl;
  const code = searchParams.get("code");
  const nextFromQuery = searchParams.get("next");
  const nextFromCookie = await readLoginNextCookie();
  const next = resolveLoginDestination(nextFromQuery, nextFromCookie);
  const cookieStore = await cookies();

  // Prefer intent from callback URL (survives Google → auth.tryesi.com), then cookie.
  const intent: AuthIntent =
    parseAuthIntent(searchParams.get("intent")) ??
    parseAuthIntent(cookieStore.get(AUTH_INTENT_COOKIE)?.value) ??
    "login";

  if (code) {
    const url = env.NEXT_PUBLIC_SUPABASE_URL;
    const key = env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !key) {
      return NextResponse.redirect(`${origin}/login?error=auth`);
    }

    // Collect Set-Cookie from exchange so they land on the redirect response.
    const sessionCookies: CookieToSet[] = [];

    const supabase = createServerClient(url, key, {
      cookieOptions: supabaseCookieOptionsForHost(
        (() => {
          try {
            return new URL(origin).hostname;
          } catch {
            return null;
          }
        })(),
      ),
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          const host = (() => {
            try {
              return new URL(origin).hostname;
            } catch {
              return null;
            }
          })();
          cookiesToSet.forEach(({ name, value, options }) => {
            const merged = withSupabaseCookieDomain(host, options);
            try {
              cookieStore.set(
                name,
                value,
                merged as Parameters<typeof cookieStore.set>[2],
              );
            } catch {
              // Request-scope store may be read-only in some contexts.
            }
            sessionCookies.push({ name, value, options: merged });
          });
        },
      },
    });

    try {
      const { error } = await withSupabaseTimeout(
        "auth.exchangeCodeForSession",
        supabase.auth.exchangeCodeForSession(code),
      );

      if (error) {
        console.error("[auth/callback] exchangeCodeForSession failed", error.message);
        const expired =
          /flow.?state|oauth.?state|expired|verifier|pkce/i.test(error.message) ||
          /database error granting user/i.test(error.message);
        return NextResponse.redirect(
          `${origin}/login?error=${expired ? "oauth_expired" : "auth"}`,
        );
      }

      {
        const {
          data: { user },
        } = await withSupabaseTimeout("auth.getUser", supabase.auth.getUser());

        if (user) {
          const existingProfile = await getProfileByUserId(user.id).catch(() => null);

          if (intent === "login") {
            // tryesi.com rule: /login only works after /signup (profile exists).
            if (!existingProfile) {
              return rejectLoginWithoutSignup(
                origin,
                supabase,
                user,
                sessionCookies,
                isIi1AuthNext(next),
              );
            }
          } else {
            // Must finish before redirect so /login can find this account.
            await ensureProfileForUser(user).catch(() => undefined);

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

        if (desktopExchangeKeyHash) {
          cookieStore.delete(DESKTOP_EXCHANGE_COOKIE);
          // Connect page re-sets cookie and runs short cancel window before finalize.
          const normalized = normalizeDesktopExchangeKeyHash(desktopExchangeKeyHash);
          const response = NextResponse.redirect(
            `${origin}/desktop/connect?desktop_exchange_key_hash=${encodeURIComponent(normalized)}`,
          );
          return applyCookies(response, sessionCookies);
        }

        await clearLoginNextCookie();
        await clearAuthIntentCookie();

        const pendingIi1 = await readPendingIi1Handle();
        const ii1Next = sanitizeIi1Next(next);
        const fromIi1 =
          isIi1AuthNext(next) ||
          isIi1AuthNext(ii1Next) ||
          Boolean(pendingIi1) ||
          next === "/welcome";
        if (user && fromIi1) {
          if (intent === "signup") {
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

        const destination =
          intent === "signup" &&
          (next === "/dashboard" ||
            next === "/workspace" ||
            next === "/welcome" ||
            next === "/choose-plan")
            ? "/choose-plan"
            : next;

        const remembered =
          user ? (await getProfileByUserId(user.id).catch(() => null))?.handle : null;
        return redirectWithReturning(origin, destination, sessionCookies, remembered);
      }
    } catch {
      // Auth host not configured or exchange failed
    }
  }

  return NextResponse.redirect(`${origin}/login?error=auth`);
}
