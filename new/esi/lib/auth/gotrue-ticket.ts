/**
 * Local AWS GoTrue ticket: HMAC-verify HS256 access tokens from cookies/Bearer.
 * Proxy and getCurrentUser must not call supabase.auth.getUser() (live RTT).
 */

import type { User } from "@supabase/supabase-js";
import {
  decodeJwtHeader,
  decodeJwtPayload,
  isExpiredAccessToken,
  isIncompatibleSupabaseAccessToken,
} from "@/lib/auth/jwt-compat";

export const GOTRUE_TICKET_GRACE_MS = 7 * 24 * 60 * 60 * 1000;
export const GOTRUE_LIVE_TIMEOUT_MS = 1500;

export type GoTrueTicketReason =
  | "ok"
  | "missing"
  | "malformed"
  | "incompatible"
  | "bad_signature"
  | "expired";

export type GoTrueTicket = {
  ok: boolean;
  reason: GoTrueTicketReason;
  user: User | null;
  accessToken: string | null;
  refreshToken: string | null;
  grace: boolean;
};

export type ParsedGoTrueCookies = {
  accessToken: string | null;
  refreshToken: string | null;
  malformed: boolean;
};

function jwtSecret(): string {
  return (
    String(process.env.GOTRUE_JWT_SECRET || "").trim() ||
    String(process.env.JWT_SECRET || "").trim()
  );
}

function emptyTicket(
  reason: GoTrueTicketReason,
  extras?: Partial<GoTrueTicket>,
): GoTrueTicket {
  return {
    ok: false,
    reason,
    user: null,
    accessToken: extras?.accessToken ?? null,
    refreshToken: extras?.refreshToken ?? null,
    grace: extras?.grace ?? false,
  };
}

function b64urlToBytes(segment: string): Uint8Array {
  const b64 = segment.replace(/-/g, "+").replace(/_/g, "/");
  const pad = b64 + "=".repeat((4 - (b64.length % 4)) % 4);
  const bin = atob(pad);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function hmacHs256Valid(token: string, secret: string): Promise<boolean> {
  const parts = token.split(".");
  if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) return false;
  try {
    const key = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(secret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["verify"],
    );
    return crypto.subtle.verify(
      "HMAC",
      key,
      b64urlToBytes(parts[2]) as BufferSource,
      new TextEncoder().encode(`${parts[0]}.${parts[1]}`),
    );
  } catch {
    return false;
  }
}

function sessionFromUnknown(value: unknown): {
  accessToken: string | null;
  refreshToken: string | null;
} | null {
  if (!value || typeof value !== "object") return null;
  const rec = value as Record<string, unknown>;
  const current =
    rec.currentSession && typeof rec.currentSession === "object"
      ? (rec.currentSession as Record<string, unknown>)
      : rec;
  const access =
    typeof current.access_token === "string" ? current.access_token.trim() : "";
  const refresh =
    typeof current.refresh_token === "string" ? current.refresh_token.trim() : "";
  if (!access) return null;
  return { accessToken: access, refreshToken: refresh || null };
}

function decodeCookiePayload(raw: string): unknown {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const candidates = [trimmed];
  try {
    candidates.push(decodeURIComponent(trimmed));
  } catch {
    /* keep raw */
  }
  for (const candidate of candidates) {
    if (candidate.startsWith("base64-")) {
      try {
        const text = new TextDecoder().decode(
          b64urlToBytes(candidate.slice("base64-".length)),
        );
        return JSON.parse(text);
      } catch {
        /* try next */
      }
    }
    try {
      return JSON.parse(candidate);
    } catch {
      /* try next */
    }
  }
  if (trimmed.split(".").length === 3) {
    return { access_token: trimmed };
  }
  return null;
}

function isAuthTokenCookieName(name: string): boolean {
  if (!name.startsWith("sb-")) return false;
  if (/code-verifier/i.test(name)) return false;
  return /^sb-.+-auth-token(?:\.\d+)?$/.test(name);
}

function cookieBaseName(name: string): { base: string; index: number } {
  const chunk = name.match(/^(.*)\.(\d+)$/);
  if (chunk) return { base: chunk[1]!, index: Number(chunk[2]) };
  return { base: name, index: 0 };
}

/**
 * Combine chunked `sb-*-auth-token` cookies. Skip code-verifier cookies.
 */
export function parseGoTrueSessionCookies(
  cookies: ReadonlyArray<{ name: string; value: string }>,
): ParsedGoTrueCookies {
  const groups = new Map<string, { index: number; value: string }[]>();
  for (const cookie of cookies) {
    if (!isAuthTokenCookieName(cookie.name)) continue;
    const { base, index } = cookieBaseName(cookie.name);
    const list = groups.get(base) ?? [];
    list.push({ index, value: cookie.value });
    groups.set(base, list);
  }

  if (groups.size === 0) {
    return { accessToken: null, refreshToken: null, malformed: false };
  }

  let sawMalformed = false;
  for (const parts of groups.values()) {
    parts.sort((a, b) => a.index - b.index);
    const combined = parts.map((p) => p.value).join("");
    const decoded = decodeCookiePayload(combined);
    if (decoded == null) {
      sawMalformed = true;
      continue;
    }
    const session = sessionFromUnknown(decoded);
    if (!session) {
      sawMalformed = true;
      continue;
    }
    return {
      accessToken: session.accessToken,
      refreshToken: session.refreshToken,
      malformed: false,
    };
  }

  return { accessToken: null, refreshToken: null, malformed: sawMalformed };
}

export function userFromAccessToken(token: string): User | null {
  const payload = decodeJwtPayload(token);
  if (!payload) return null;
  const sub = String(payload.sub || "").trim();
  if (!sub) return null;
  const email =
    typeof payload.email === "string" && payload.email.includes("@")
      ? payload.email.trim()
      : undefined;
  const now = new Date().toISOString();
  return {
    id: sub,
    email,
    app_metadata:
      payload.app_metadata && typeof payload.app_metadata === "object"
        ? (payload.app_metadata as User["app_metadata"])
        : {},
    user_metadata:
      payload.user_metadata && typeof payload.user_metadata === "object"
        ? (payload.user_metadata as User["user_metadata"])
        : {},
    aud: String(payload.aud || "authenticated"),
    role: String(payload.role || "authenticated"),
    created_at: now,
  } as User;
}

export function localTicketMeansSignedIn(ticket: GoTrueTicket): boolean {
  return ticket.ok;
}

export async function trustLocalAccessToken(
  token: string | null | undefined,
  opts?: { hasRefresh?: boolean },
): Promise<GoTrueTicket> {
  const raw = typeof token === "string" ? token.trim() : "";
  const hasRefresh = Boolean(opts?.hasRefresh);
  if (!raw) return emptyTicket("missing");

  const header = decodeJwtHeader(raw);
  const payload = decodeJwtPayload(raw);
  if (!header || !payload) return emptyTicket("malformed", { accessToken: raw });

  if (isIncompatibleSupabaseAccessToken(raw)) {
    return emptyTicket("incompatible", { accessToken: raw });
  }

  const alg = String(header.alg || "").trim().toUpperCase();
  if (alg && alg !== "HS256") {
    return emptyTicket("incompatible", { accessToken: raw });
  }

  const secret = jwtSecret();
  if (secret) {
    const valid = await hmacHs256Valid(raw, secret);
    if (!valid) return emptyTicket("bad_signature", { accessToken: raw });
  }

  const user = userFromAccessToken(raw);
  if (!user) return emptyTicket("malformed", { accessToken: raw });

  const exp = Number(payload.exp);
  const expMs = Number.isFinite(exp) && exp > 0 ? exp * 1000 : 0;
  const expired = isExpiredAccessToken(raw);

  if (expired) {
    if (!expMs) return emptyTicket("expired", { accessToken: raw, user });
    const pastMs = Date.now() - expMs;
    if (pastMs > GOTRUE_TICKET_GRACE_MS) {
      return emptyTicket("expired", { accessToken: raw, user });
    }
    if (!hasRefresh) {
      return emptyTicket("expired", { accessToken: raw, user });
    }
    return {
      ok: true,
      reason: "ok",
      user,
      accessToken: raw,
      refreshToken: null,
      grace: true,
    };
  }

  return {
    ok: true,
    reason: "ok",
    user,
    accessToken: raw,
    refreshToken: null,
    grace: false,
  };
}

export async function trustLocalCookieSession(
  cookies: ReadonlyArray<{ name: string; value: string }>,
): Promise<GoTrueTicket> {
  const parsed = parseGoTrueSessionCookies(cookies);
  if (parsed.malformed) return emptyTicket("malformed");
  if (!parsed.accessToken) return emptyTicket("missing");

  const ticket = await trustLocalAccessToken(parsed.accessToken, {
    hasRefresh: Boolean(parsed.refreshToken),
  });
  return {
    ...ticket,
    refreshToken: parsed.refreshToken,
  };
}
