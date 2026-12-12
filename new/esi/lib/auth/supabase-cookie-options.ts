/**
 * Shared GoTrue cookie options so tryesi.com product hosts share one session
 * (tryesi.com, www, ii.tryesi.com, vault.tryesi.com, line.tryesi.com) until Sign out.
 * esixvv.com is a different site, so its cookies stay host-only.
 * p4x2q8 and test / localhost stay host-only so stage identity planes do not mix.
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
    const domain = sharedAuthCookieDomain();
    const bare = host.split(":")[0].trim();
    // Browsers drop Domain= when it is not a parent of the current host.
    // wedoudin.com stays host-only until NEXT_PUBLIC_AUTH_COOKIE_DOMAIN is .wedoudin.com.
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
  const domains = new Set<string>([".tryesi.com", sharedAuthCookieDomain()]);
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
