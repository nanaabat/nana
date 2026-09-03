/**
 * Auth session helpers. Single place for "get current user" and session checks.
 * Used by app layout, API routes, and protected pages.
 * See docs/esi-code-structure-quick-reference.md.
 */

import { createSupabaseServerClient } from "@/lib/db/server";
import { createSupabaseBrowserClient } from "@/lib/db/client";
import { isSupabaseConfigured } from "@/lib/auth/supabase-config";
import {
  isExpiredAccessToken,
  isIncompatibleSupabaseAccessToken,
} from "@/lib/auth/jwt-compat";
import { resolveUserFromDeviceLeaseHeaders } from "@/lib/echo/device-lease";
import {
  hasSupabaseAuthCookies,
  withSupabaseTimeout,
} from "@/lib/db/supabase-timeout";
import { env } from "@/config/env";
import { createClient } from "@supabase/supabase-js";
import { cookies, headers as nextHeaders } from "next/headers";
import type { User } from "@supabase/supabase-js";

function bearerTokenFromAuthHeader(authHeader: string | null): string | null {
  if (!authHeader?.toLowerCase().startsWith("bearer ")) return null;
  const token = authHeader.slice("Bearer ".length).trim();
  return token.length > 0 ? token : null;
}

/** Server-only: get current user. Returns null if not authenticated or Supabase not configured. */
export async function getCurrentUser(): Promise<User | null> {
  if (!isSupabaseConfigured()) return null;

  try {
    const headers = await nextHeaders();
    const bearerToken = bearerTokenFromAuthHeader(headers.get("authorization"));

    if (!bearerToken) {
      const cookieStore = await cookies();
      if (!hasSupabaseAuthCookies(cookieStore.getAll())) {
        return resolveUserFromDeviceLeaseHeaders(headers);
      }
    }

    // Rhino / desktop send Authorization: Bearer <jwt>. Validate explicitly cookie
    // getUser() without a jwt can hang or return null while PostgREST headers are set.
    if (bearerToken) {
      // Cloud ES256 / wrong-issuer leftovers after AWS cutover: skip GoTrue round-trip
      // (otherwise Desk/API waits ~8s per call and feels frozen).
      if (
        isIncompatibleSupabaseAccessToken(bearerToken) ||
        isExpiredAccessToken(bearerToken)
      ) {
        const leased = await resolveUserFromDeviceLeaseHeaders(headers);
        if (leased) return leased;
        if (isIncompatibleSupabaseAccessToken(bearerToken)) return null;
      }

      const url = env.NEXT_PUBLIC_SUPABASE_URL;
      const key = env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
      if (!url || !key) {
        return resolveUserFromDeviceLeaseHeaders(headers);
      }

      const supabase = createClient(url, key, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const {
        data: { user },
        error,
      } = await withSupabaseTimeout(
        "getCurrentUser.bearer",
        supabase.auth.getUser(bearerToken),
      );
      if (!error && user) return user;
      return resolveUserFromDeviceLeaseHeaders(headers);
    }

    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
    } = await withSupabaseTimeout("getCurrentUser", supabase.auth.getUser());
    return user;
  } catch {
    return null;
  }
}

/** Server-only: Supabase access token for Rhino handoff / setup scripts. */
export async function getServerAccessToken(): Promise<string | null> {
  if (!isSupabaseConfigured()) return null;

  try {
    const headers = await nextHeaders();
    const bearerToken = bearerTokenFromAuthHeader(headers.get("authorization"));
    if (bearerToken) return bearerToken;

    const supabase = await createSupabaseServerClient();
    const {
      data: { session },
    } = await withSupabaseTimeout("getServerAccessToken", supabase.auth.getSession());
    return session?.access_token ?? null;
  } catch {
    return null;
  }
}

/** Server-only: Supabase refresh token for Rhino handoff (long-lived session renewal). */
export async function getServerRefreshToken(): Promise<string | null> {
  if (!isSupabaseConfigured()) return null;

  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { session },
    } = await withSupabaseTimeout("getServerRefreshToken", supabase.auth.getSession());
    return session?.refresh_token ?? null;
  } catch {
    return null;
  }
}

/** Client-only: get session. Use in Client Components. */
export async function getSession() {
  if (!isSupabaseConfigured()) return null;

  try {
    const supabase = createSupabaseBrowserClient();
    const {
      data: { session },
    } = await supabase.auth.getSession();
    return session;
  } catch {
    return null;
  }
}
