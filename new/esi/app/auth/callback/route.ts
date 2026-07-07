/**
 * Supabase Auth callback. Handles magic link and OAuth redirects.
 * Supabase redirects here after sign-in; we exchange code for session and redirect to dashboard.
 * See docs/esi-begin-and-beta-auth-plan.md.
 *
 * Desktop handoff: after `exchangeCodeForSession`, we finalize in-process when possible so the
 * session cookie is fully applied before updating `desktop_auth_requests` (avoids a race where
 * a separate GET /api/desktop/auth/finalize saw no session).
 */

import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createSupabaseServerClient } from "@/lib/db/server";
import { withSupabaseTimeout } from "@/lib/db/supabase-timeout";
import { finalizeDesktopAuthRequest } from "@/lib/desktop/finalize-desktop-auth";
import { normalizeDesktopExchangeKeyHash } from "@/lib/desktop/exchange-key-hash";
import { ensureProfileForUser } from "@/lib/db/profiles";
import {
  RETURNING_VISITOR_COOKIE,
  RETURNING_VISITOR_MAX_AGE,
} from "@/lib/auth/returning-visitor";
import {
  clearLoginNextCookie,
  readLoginNextCookie,
  resolveLoginDestination,
} from "@/lib/auth/login-next-cookie";

function redirectWithReturning(origin: string, path: string): NextResponse {
  const response = NextResponse.redirect(`${origin}${path}`);
  response.cookies.set(RETURNING_VISITOR_COOKIE, "1", {
    path: "/",
    maxAge: RETURNING_VISITOR_MAX_AGE,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
  });
  return response;
}

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const nextFromQuery = searchParams.get("next");
  const nextFromCookie = await readLoginNextCookie();
  const next = resolveLoginDestination(nextFromQuery, nextFromCookie);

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
          void ensureProfileForUser(user).catch(() => undefined);
        }

        const cookieStore = await cookies();
        const raw = cookieStore.get("esi_desktop_exchange_key_hash")?.value ?? null;
        let desktopExchangeKeyHash: string | null = null;
        if (raw) {
          try {
            desktopExchangeKeyHash = decodeURIComponent(raw);
          } catch {
            desktopExchangeKeyHash = raw;
          }
        }

        if (desktopExchangeKeyHash) {
          cookieStore.delete("esi_desktop_exchange_key_hash");

          const fin = await finalizeDesktopAuthRequest(supabase, desktopExchangeKeyHash);
          if (!fin.ok) {
            // 409 = no pending row (wrong/expired key). Web sign-in still succeeded; desktop must start again.
            if (fin.status === 409) {
              /* fall through to dashboard */
            } else {
              const normalized = normalizeDesktopExchangeKeyHash(desktopExchangeKeyHash);
              return NextResponse.redirect(
                `${origin}/api/desktop/auth/finalize?exchange_key_hash=${encodeURIComponent(normalized)}`
              );
            }
          }
        }

        await clearLoginNextCookie();
        return redirectWithReturning(origin, next);
      }
    } catch {
      // Supabase not configured or exchange failed
    }
  }

  return NextResponse.redirect(`${origin}/login?error=auth`);
}
