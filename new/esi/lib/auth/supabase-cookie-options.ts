/**
 * Auth cookie parent.
 * Esi product hosts (tryesi.com, www, ii, vault, line) share `.tryesi.com`.
 * Doud (wedoudin.com) uses `.wedoudin.com` and does not fall back to `.tryesi.com`.
 * esixvv.com stays host-only. p4x2q8, test, and localhost stay host-only.
 */

import { hostAcceptsCookieDomain, sharedAuthCookieDomain } from "@/lib/config/doud-domain-env";
import { ESI_II1_HOST, ESI_VAULT_HOST } from "@/lib/config/public-hosts";

export const SUPABASE_COOKIE_MAX_AGE_SECONDS = 400 * 24 * 60 * 60;

/** Hosts that share the production GoTrue identity plane. Not p4x2q8. */
const SHARED_SESSION_HOSTS = new Set([
  "tryesi.com",
  "www.tryesi.com",
  ESI_II1_HOST.toLowerCase(),
  ESI_VAULT_HOST.toLowerCase(),
  "line.tryesi.com",
  "wedoudin.com",
  "www.wedoudin.com",
]);

export type SupabaseCookieOptions = {
  path: string;
  sameSite: "lax";
  maxAge: number;
  secure: boolean;
  httpOnly: boolean;
  domain?: string;
};

function cookieSecure(host: string | null | undefined): boolean {
  return (
    process.env.NODE_ENV === "production" ||
    Boolean(host && !/^(localhost|127\.0\.0\.1)(:|$)/i.test(host))
  );
}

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
  const base: SupabaseCookieOptions = {
    path: "/",
    sameSite: "lax",
    maxAge: SUPABASE_COOKIE_MAX_AGE_SECONDS,
    secure: cookieSecure(host),
    httpOnly: true,
  };
  if (host && hostnameAllowsSharedAuthCookie(host)) {
    const domain = sharedAuthCookieDomain(host);
    const bare = host.split(":")[0].trim();
    if (hostAcceptsCookieDomain(bare, domain)) {
      return { ...base, domain };
    }
  }
  return base;
}

/** Merge shared domain onto Set-Cookie options from @supabase/ssr. Always httpOnly. */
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
    httpOnly: true,
    ...(shared.domain ? { domain: shared.domain } : {}),
  };
}

/**
 * Cookie option sets used to expire GoTrue `sb-*` cookies on Sign out.
 * Product hosts always include `.tryesi.com` so leftover shared cookies clear.
 */
export function expireGoTrueCookieOptionSets(
  host: string | null | undefined,
): SupabaseCookieOptions[] {
  const secure = cookieSecure(host);
  const hostOnly: SupabaseCookieOptions = {
    path: "/",
    sameSite: "lax",
    maxAge: 0,
    secure,
    httpOnly: true,
  };
  const domains = new Set<string>([".tryesi.com", ".wedoudin.com", sharedAuthCookieDomain(host)]);
  const shared = [...domains].map(
    (domain): SupabaseCookieOptions => ({
      ...hostOnly,
      domain,
    }),
  );
  if (hostnameAllowsSharedAuthCookie(host)) {
    return [hostOnly, ...shared];
  }
  const bare = host?.split(":")[0]?.trim().toLowerCase() ?? "";
  if (bare === "tryesi.com" || bare.endsWith(".tryesi.com")) {
    return [hostOnly, ...shared];
  }
  return [hostOnly];
}
