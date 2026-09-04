/**
 * Shared GoTrue cookie options so prod product hosts share one session
 * (tryesi.com + ii.tryesi.com + p4x2q8) until Sign out.
 * Test / localhost stay host-only so stage identity planes do not mix.
 */

import {
  ESI_BETA_PREVIEW_HOST,
  ESI_II1_HOST,
} from "@/lib/config/public-hosts";

export const SUPABASE_COOKIE_MAX_AGE_SECONDS = 400 * 24 * 60 * 60;

/** Hosts that share the production GoTrue identity plane. */
const SHARED_SESSION_HOSTS = new Set([
  "tryesi.com",
  "www.tryesi.com",
  ESI_II1_HOST.toLowerCase(),
  ESI_BETA_PREVIEW_HOST.toLowerCase(),
  "line.tryesi.com",
]);

export type SupabaseCookieOptions = {
  path: string;
  sameSite: "lax";
  maxAge: number;
  secure: boolean;
  domain?: string;
};

export function hostnameAllowsSharedAuthCookie(
  host: string | null | undefined,
): boolean {
  if (!host) return false;
  const bare = host.split(":")[0].trim().toLowerCase();
  return SHARED_SESSION_HOSTS.has(bare);
}

export function supabaseCookieOptionsForHost(
  host: string | null | undefined,
): SupabaseCookieOptions {
  const secure =
    process.env.NODE_ENV === "production" ||
    Boolean(host && !/^(localhost|127\.0\.0\.1)(:|$)/i.test(host));
  const base: SupabaseCookieOptions = {
    path: "/",
    sameSite: "lax",
    maxAge: SUPABASE_COOKIE_MAX_AGE_SECONDS,
    secure,
  };
  if (hostnameAllowsSharedAuthCookie(host)) {
    return { ...base, domain: ".tryesi.com" };
  }
  return base;
}

/** Merge shared domain onto Set-Cookie options from @supabase/ssr. */
export function withSupabaseCookieDomain(
  host: string | null | undefined,
  options?: Record<string, unknown> | null,
): Record<string, unknown> {
  const shared = supabaseCookieOptionsForHost(host);
  return {
    ...(options ?? {}),
    path: shared.path,
    sameSite: shared.sameSite,
    maxAge: shared.maxAge,
    secure: shared.secure,
    ...(shared.domain ? { domain: shared.domain } : {}),
  };
}
