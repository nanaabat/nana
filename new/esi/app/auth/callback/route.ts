/**
 * Supabase Auth callback for tryesi.com (and previews).
 * Signup creates a profile; login requires an existing signed-up profile.
 */

import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import type { User } from "@supabase/supabase-js";
import { createSupabaseServerClient } from "@/lib/db/server";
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

function redirectWithReturning(origin: string, path: string): NextResponse {
  const response = NextResponse.redirect(`${origin}${path}`);
  response.cookies.set(RETURNING_VISITOR_COOKIE, "1", {
    path: "/",
    maxAge: RETURNING_VISITOR_MAX_AGE,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
  });
  response.cookies.delete(AUTH_INTENT_COOKIE);
  response.cookies.delete(TERMS_ACCEPT_COOKIE);
  return response;
}

function redirectNoAccount(origin: string): NextResponse {
  const response = NextResponse.redirect(`${origin}/signup?error=no_account`);
  response.cookies.delete(AUTH_INTENT_COOKIE);
  return response;
}

async function rejectLoginWithoutSignup(
  origin: string,
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>,
  user: User,
): Promise<NextResponse> {
  const admin = createSupabaseServiceRoleClient();
  if (admin) {
    await admin.auth.admin.deleteUser(user.id).catch(() => undefined);
  }
  await supabase.auth.signOut().catch(() => undefined);
  await clearLoginNextCookie();
  await clearAuthIntentCookie();
  return redirectNoAccount(origin);
}

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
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
    try {
      const supabase = await createSupabaseServerClient();

      const { error } = await withSupabaseTimeout(
        "auth.exchangeCodeForSession",
        supabase.auth.exchangeCodeForSession(code),
      );

      if (!error) {
        const {
          data: { user },
        } = await withSupabaseTimeout("auth.getUser", supabase.auth.getUser());

        if (user) {
          const existingProfile = await getProfileByUserId(user.id).catch(() => null);

          if (intent === "login") {
            // tryesi.com rule: /login only works after /signup (profile exists).
            if (!existingProfile) {
              return rejectLoginWithoutSignup(origin, supabase, user);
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
                // Cookie malformed — skip; user can re-accept later at checkout.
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
          // Require explicit confirm — do not auto-bind tokens from a stuffed cookie/query.
          const normalized = normalizeDesktopExchangeKeyHash(desktopExchangeKeyHash);
          return NextResponse.redirect(
            `${origin}/login/desktop-link?exchange_key_hash=${encodeURIComponent(normalized)}`,
          );
        }

        await clearLoginNextCookie();
        await clearAuthIntentCookie();

        const destination =
          intent === "signup" &&
          (next === "/dashboard" ||
            next === "/workspace" ||
            next === "/welcome" ||
            next === "/choose-plan")
            ? "/choose-plan"
            : next;

        return redirectWithReturning(origin, destination);
      }
    } catch {
      // Supabase not configured or exchange failed
    }
  }

  return NextResponse.redirect(`${origin}/login?error=auth`);
}
