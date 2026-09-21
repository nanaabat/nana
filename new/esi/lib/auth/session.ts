/**
 * Auth session helpers. Single place for "get current user" and session checks.
 * Cookie and Bearer identity come from the local GoTrue ticket (HMAC).
 * Never call supabase.auth.getUser() on this path.
 * See docs/esi-code-structure-quick-reference.md.
 */

import { createSupabaseServerClient } from "@/lib/db/server";
import { createSupabaseBrowserClient } from "@/lib/db/client";
import { isSupabaseConfigured } from "@/lib/auth/supabase-config";
import { isIncompatibleSupabaseAccessToken } from "@/lib/auth/jwt-compat";
import {
  trustLocalAccessToken,
  trustLocalCookieSession,
} from "@/lib/auth/gotrue-ticket";
import { resolveUserFromDeviceLeaseHeaders } from "@/lib/echo/device-lease";
import { withSupabaseTimeout } from "@/lib/db/supabase-timeout";
import { cookies, headers as nextHeaders } from "next/headers";
import type { User } from "@supabase/supabase-js";

function bearerTokenFromAuthHeader(authHeader: string | null): string | null {
  if (!authHeader?.toLowerCase().startsWith("bearer ")) return null;
  const token = authHeader.slice("Bearer ".length).trim();
  return token.length > 0 ? token : null;
}

/**
 * CAD requests can present both a GoTrue bearer and a device lease.
 * They are not always the same auth user. Callers that create vaults
 * (OooConnect link) need both so the vault lands on the tryesi account.
 */
export async function resolvePresentedUsers(): Promise<{
  ticketUser: User | null;
  leaseUser: User | null;
}> {
  if (!isSupabaseConfigured()) return { ticketUser: null, leaseUser: null };
  try {
    const headers = await nextHeaders();
    const bearerToken = bearerTokenFromAuthHeader(headers.get("authorization"));
    let ticketUser: User | null = null;
    if (bearerToken && !isIncompatibleSupabaseAccessToken(bearerToken)) {
      const ticket = await trustLocalAccessToken(bearerToken, { hasRefresh: true });
      if (ticket.ok && ticket.user) ticketUser = ticket.user;
    }
    const leaseUser = await resolveUserFromDeviceLeaseHeaders(headers);
    return { ticketUser, leaseUser };
  } catch {
    return { ticketUser: null, leaseUser: null };
  }
}

/** Server-only: get current user. Returns null if not authenticated or Supabase not configured. */
export async function getCurrentUser(): Promise<User | null> {
  if (!isSupabaseConfigured()) return null;

  try {
    const headers = await nextHeaders();
    const bearerToken = bearerTokenFromAuthHeader(headers.get("authorization"));

    if (bearerToken) {
      if (isIncompatibleSupabaseAccessToken(bearerToken)) {
        return resolveUserFromDeviceLeaseHeaders(headers);
      }
      // CAD Bearer has no cookies; refresh lives in ~/.esi. Allow the 7-day HMAC grace.
      const ticket = await trustLocalAccessToken(bearerToken, { hasRefresh: true });
      if (ticket.ok && ticket.user) return ticket.user;
      return resolveUserFromDeviceLeaseHeaders(headers);
    }

    const cookieStore = await cookies();
    const ticket = await trustLocalCookieSession(cookieStore.getAll());
    if (ticket.ok && ticket.user) return ticket.user;
    return resolveUserFromDeviceLeaseHeaders(headers);
  } catch {
    try {
      const cookieStore = await cookies();
      const ticket = await trustLocalCookieSession(cookieStore.getAll());
      if (ticket.ok && ticket.user) return ticket.user;
      const headers = await nextHeaders();
      return resolveUserFromDeviceLeaseHeaders(headers);
    } catch {
      return null;
    }
  }
}

/** Server-only: Supabase access token for Rhino handoff / setup scripts. */
export async function getServerAccessToken(): Promise<string | null> {
  if (!isSupabaseConfigured()) return null;

  try {
    const headers = await nextHeaders();
    const bearerToken = bearerTokenFromAuthHeader(headers.get("authorization"));
    if (bearerToken) {
      if (!isIncompatibleSupabaseAccessToken(bearerToken)) {
        const ticket = await trustLocalAccessToken(bearerToken, { hasRefresh: true });
        if (ticket.ok && ticket.accessToken) return ticket.accessToken;
      }
    }

    const cookieStore = await cookies();
    const local = await trustLocalCookieSession(cookieStore.getAll());
    if (local.ok && local.accessToken) return local.accessToken;

    const supabase = await createSupabaseServerClient();
    const {
      data: { session },
    } = await withSupabaseTimeout("getServerAccessToken", supabase.auth.getSession());
    return session?.access_token ?? null;
  } catch {
    try {
      const cookieStore = await cookies();
      const ticket = await trustLocalCookieSession(cookieStore.getAll());
      if (ticket.ok && ticket.accessToken) return ticket.accessToken;
    } catch {
      /* fall through */
    }
    return null;
  }
}

/** Server-only: Supabase refresh token for Rhino handoff (long-lived session renewal). */
export async function getServerRefreshToken(): Promise<string | null> {
  if (!isSupabaseConfigured()) return null;

  try {
    const cookieStore = await cookies();
    const local = await trustLocalCookieSession(cookieStore.getAll());
    if (local.ok && local.refreshToken) return local.refreshToken;

    const supabase = await createSupabaseServerClient();
    const {
      data: { session },
    } = await withSupabaseTimeout("getServerRefreshToken", supabase.auth.getSession());
    return session?.refresh_token ?? null;
  } catch {
    try {
      const cookieStore = await cookies();
      const ticket = await trustLocalCookieSession(cookieStore.getAll());
      if (ticket.ok && ticket.refreshToken) return ticket.refreshToken;
    } catch {
      /* fall through */
    }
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
