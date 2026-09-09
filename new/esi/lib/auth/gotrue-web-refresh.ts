/**
 * Stay signed in on the website (II.I phone home and Chronicle) until Sign out.
 *
 * Access JWTs expire in about an hour. Cookies last 400 days and include a
 * refresh token. Proxy refreshes on document navigations so Safari does not
 * bounce to welcome after the old 7-day grace.
 */

import type { NextRequest, NextResponse } from "next/server";
import { decodeJwtPayload } from "@/lib/auth/jwt-compat";
import {
  applyGoTrueSessionCookies,
  encodeGoTrueSessionCookieParts,
  gotrueSessionCookieName,
  gotrueAnonKey,
  gotruePublicUrl,
  isGoTruePublicConfigured,
  parseGoTrueTokenSession,
  type GoTrueTokenSession,
} from "@/lib/auth/gotrue-session-cookies";
import {
  trustLocalAccessToken,
  type GoTrueTicket,
} from "@/lib/auth/gotrue-ticket";
import { expireGoTrueCookieOptionSets } from "@/lib/auth/supabase-cookie-options";

export const WEB_REFRESH_SKEW_MS = 10 * 60 * 1000;

export function isDocumentNavigation(request: {
  headers: Headers;
  nextUrl: { pathname: string };
}): boolean {
  const path = request.nextUrl.pathname;
  if (path.startsWith("/api/") || path.startsWith("/_next/")) return false;
  if (request.headers.get("rsc") === "1") return false;
  if (request.headers.get("next-router-prefetch") === "1") return false;
  const dest = (request.headers.get("sec-fetch-dest") || "").toLowerCase();
  return dest === "document" || dest === "";
}

export function accessTokenNearExpiry(
  token: string | null | undefined,
  now = Date.now(),
): boolean {
  const payload = decodeJwtPayload(token || "");
  const exp = Number(payload?.exp);
  if (!Number.isFinite(exp) || exp <= 0) return true;
  return exp * 1000 <= now + WEB_REFRESH_SKEW_MS;
}

export function ticketNeedsWebRefresh(ticket: GoTrueTicket): boolean {
  if (!ticket.refreshToken) return false;
  if (ticket.reason === "incompatible" || ticket.reason === "bad_signature") {
    return false;
  }
  if (!ticket.ok) return true;
  if (ticket.grace) return true;
  return accessTokenNearExpiry(ticket.accessToken);
}

async function gotrueRefreshGrant(
  refreshToken: string,
): Promise<{ session: GoTrueTokenSession | null; invalid: boolean }> {
  if (!isGoTruePublicConfigured()) {
    return { session: null, invalid: false };
  }
  const key = gotrueAnonKey();
  try {
    const res = await fetch(`${gotruePublicUrl()}/auth/v1/token?grant_type=refresh_token`, {
      method: "POST",
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ refresh_token: refreshToken }),
      cache: "no-store",
    });
    const json = await res.json().catch(() => null);
    if (!res.ok) {
      const msg = JSON.stringify(json || {});
      const invalid = /invalid_grant|refresh_token|already used/i.test(msg);
      return { session: null, invalid };
    }
    return { session: parseGoTrueTokenSession(json), invalid: false };
  } catch {
    return { session: null, invalid: false };
  }
}

function expireSessionCookies(
  request: NextRequest,
  response: NextResponse,
): void {
  const optionSets = expireGoTrueCookieOptionSets(request.nextUrl.hostname);
  const names = new Set(
    request.cookies
      .getAll()
      .map((c) => c.name)
      .filter((name) => name.startsWith("sb-")),
  );
  for (const name of names) {
    for (const opts of optionSets) {
      response.cookies.set(name, "", opts);
    }
  }
}

/** Refresh onto the response when this is a real page open, not an API/RSC storm. */
export async function attachRefreshedGoTrueSession(
  request: NextRequest,
  response: NextResponse,
  ticket: GoTrueTicket,
): Promise<GoTrueTicket> {
  if (!ticketNeedsWebRefresh(ticket) || !isDocumentNavigation(request)) {
    return ticket;
  }
  const refresh = ticket.refreshToken;
  if (!refresh) return ticket;

  const { session, invalid } = await gotrueRefreshGrant(refresh);
  if (!session) {
    if (invalid) {
      expireSessionCookies(request, response);
      return {
        ok: false,
        reason: "expired",
        user: null,
        accessToken: null,
        refreshToken: null,
        grace: false,
      };
    }
    return ticket;
  }

  applyGoTrueSessionCookies(response, session, request.nextUrl.hostname);
  // Server Components on this navigation must see the renewed session too.
  const base = gotrueSessionCookieName();
  for (const cookie of request.cookies.getAll()) {
    if (cookie.name === base || cookie.name.startsWith(base + ".")) request.cookies.delete(cookie.name);
  }
  for (const cookie of encodeGoTrueSessionCookieParts(session)) request.cookies.set(cookie.name, cookie.value);
  const next = await trustLocalAccessToken(session.accessToken, { hasRefresh: true });
  return { ...next, refreshToken: session.refreshToken };
}
