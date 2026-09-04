/**
 * GoTrue session cookies. Edge-safe (no node:crypto) so proxy can refresh
 * II.I / Chronicle without logging people out when the access JWT expires.
 */

import { env } from "@/config/env";
import { userFromAccessToken } from "@/lib/auth/gotrue-ticket";
import {
  supabaseCookieOptionsForHost,
  withSupabaseCookieDomain,
} from "@/lib/auth/supabase-cookie-options";
import type { User } from "@supabase/supabase-js";

const SESSION_COOKIE_CHUNK = 3180;

export type GoTrueTokenSession = {
  accessToken: string;
  refreshToken: string | null;
  expiresIn: number;
  expiresAt: number;
  tokenType: string;
  user: User | null;
};

export function gotruePublicUrl(): string {
  const url = (
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    env.NEXT_PUBLIC_SUPABASE_URL ||
    ""
  ).replace(/\/+$/, "");
  return url;
}

export function gotrueAnonKey(): string {
  return (
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    ""
  );
}

export function isGoTruePublicConfigured(): boolean {
  return Boolean(gotruePublicUrl() && gotrueAnonKey());
}

export function gotrueSessionCookieName(authUrl = gotruePublicUrl()): string {
  let host = "auth";
  try {
    host = new URL(authUrl).hostname.split(".")[0] || "auth";
  } catch {
    host = "auth";
  }
  return `sb-${host}-auth-token`;
}

function utf8ToBase64Url(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let bin = "";
  for (const byte of bytes) bin += String.fromCharCode(byte);
  const b64 = btoa(bin);
  return b64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

export function parseGoTrueTokenSession(body: unknown): GoTrueTokenSession | null {
  if (!body || typeof body !== "object") return null;
  const rec = body as Record<string, unknown>;
  const access = typeof rec.access_token === "string" ? rec.access_token.trim() : "";
  if (!access) return null;
  const refresh =
    typeof rec.refresh_token === "string" && rec.refresh_token.trim()
      ? rec.refresh_token.trim()
      : null;
  const expiresIn =
    typeof rec.expires_in === "number" && Number.isFinite(rec.expires_in)
      ? rec.expires_in
      : 3600;
  const expiresAt =
    typeof rec.expires_at === "number" && Number.isFinite(rec.expires_at)
      ? rec.expires_at
      : Math.floor(Date.now() / 1000) + expiresIn;
  const user =
    rec.user && typeof rec.user === "object"
      ? (rec.user as User)
      : userFromAccessToken(access);
  return {
    accessToken: access,
    refreshToken: refresh,
    expiresIn,
    expiresAt,
    tokenType: typeof rec.token_type === "string" ? rec.token_type : "bearer",
    user,
  };
}

export function encodeGoTrueSessionCookieParts(
  session: GoTrueTokenSession,
  authUrl = gotruePublicUrl(),
): { name: string; value: string }[] {
  const name = gotrueSessionCookieName(authUrl);
  const payload = {
    access_token: session.accessToken,
    refresh_token: session.refreshToken ?? "",
    expires_in: session.expiresIn,
    expires_at: session.expiresAt,
    token_type: session.tokenType,
    user: session.user,
  };
  const encoded = `base64-${utf8ToBase64Url(JSON.stringify(payload))}`;
  if (encoded.length <= SESSION_COOKIE_CHUNK) {
    return [{ name, value: encoded }];
  }
  const parts: { name: string; value: string }[] = [];
  for (let i = 0, idx = 0; i < encoded.length; i += SESSION_COOKIE_CHUNK, idx += 1) {
    parts.push({
      name: `${name}.${idx}`,
      value: encoded.slice(i, i + SESSION_COOKIE_CHUNK),
    });
  }
  return parts;
}

export function applyGoTrueSessionCookies(
  response: { cookies: { set: (name: string, value: string, options?: object) => void } },
  session: GoTrueTokenSession,
  host: string | null,
): void {
  const options = withSupabaseCookieDomain(host, supabaseCookieOptionsForHost(host));
  for (const { name, value } of encodeGoTrueSessionCookieParts(session)) {
    response.cookies.set(name, value, options);
  }
}
