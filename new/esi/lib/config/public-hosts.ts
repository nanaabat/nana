/**
 * Canonical public web URLs used for theme routing, auth allowlists, and CI smoke checks.
 * The marketing site ships on esixvv.com. tryesi.com and www.tryesi.com 308 to that apex.
 * vault.tryesi.com, ii.tryesi.com, and legacy.tryesi.com stay on those hosts.
 * esi-main.vercel.app stays as a Vercel alias.
 */

export const ESI_TEST_WEB_URL = "https://esi-test.vercel.app";

/** Opaque developer stage host (esi-test) not linked publicly; see docs/RELEASE_STAGES.md */
export const ESI_DEV_PREVIEW_HOST = "m7k9n2.tryesi.com";

export const ESI_DEV_PREVIEW_WEB_URL = `https://${ESI_DEV_PREVIEW_HOST}`;

/** Marketing apex. tryesi.com and www.tryesi.com permanently redirect here. */
export const ESI_MARKETING_HOST = "esixvv.com";

/** Primary production URL (custom domain). */
export const ESI_MAIN_WEB_URL = `https://${ESI_MARKETING_HOST}`;

/** Hosts that must 308 to the marketing apex, preserving path and query. */
const MARKETING_REDIRECT_HOSTS = new Set([
  "www.esixvv.com",
  "tryesi.com",
  "www.tryesi.com",
]);

/**
 * 308 target for retired marketing hosts and www.esixvv.com.
 * Product hosts (vault, ii, legacy, preview) are not redirected.
 */
export function marketingApexRedirectUrl(input: URL): URL | null {
  const host = input.hostname.split(":")[0].toLowerCase();
  if (!MARKETING_REDIRECT_HOSTS.has(host)) return null;
  // Stripe does not follow redirects. Keep the existing webhook URL on tryesi.com.
  if (input.pathname === "/api/billing/webhooks/stripe" || input.pathname.startsWith("/api/billing/webhooks/stripe/")) {
    return null;
  }
  const next = new URL(input.toString());
  next.protocol = "https:";
  next.hostname = ESI_MARKETING_HOST;
  next.port = "";
  return next;
}

/**
 * Public origin for marketing links, email, and metadata.
 * Preview and local URLs stay put. A stale tryesi.com app URL becomes esixvv.com.
 */
export function resolveMarketingAppOrigin(raw?: string | null): string {
  const value = (raw ?? "").trim();
  if (!value) return ESI_MAIN_WEB_URL;
  try {
    const url = new URL(value.includes("://") ? value : `https://${value}`);
    const host = url.hostname.toLowerCase();
    if (host === ESI_MARKETING_HOST || MARKETING_REDIRECT_HOSTS.has(host)) {
      return ESI_MAIN_WEB_URL;
    }
    return `${url.protocol}//${url.host}`;
  } catch {
    return ESI_MAIN_WEB_URL;
  }
}

/** Opaque admin-beta host (esi-main preview) ESI_ADMIN_EMAILS only; not guessable. */
export const ESI_BETA_PREVIEW_HOST = "p4x2q8.tryesi.com";

export const ESI_BETA_PREVIEW_WEB_URL = `https://${ESI_BETA_PREVIEW_HOST}`;

/**
 * II.I product host. Browsers cannot open bare `ii.i` (.i is not a public TLD).
 * `ii.tryesi.com` is the typeable URL; `/ii.i` works on every ESI host.
 */
export const ESI_II1_HOST = "ii.tryesi.com";

export const ESI_II1_WEB_URL = `https://${ESI_II1_HOST}`;

/**
 * Vault phone home host (Verse / Vaurs / Vous / Vault dock).
 * Separate bookmark from II.I social (`ii.tryesi.com`).
 */
export const ESI_VAULT_HOST = "vault.tryesi.com";

export const ESI_VAULT_WEB_URL = `https://${ESI_VAULT_HOST}`;

/** Brand paths that open the II.I front door (welcome, or feed when signed in). */
export const ESI_II1_BRAND_PATHS = ["/ii.i", "/II.I", "/ii", "/III"] as const;

export function isIi1ProductHost(host: string | null | undefined): boolean {
  if (!host) return false;
  return host.split(":")[0].toLowerCase() === ESI_II1_HOST;
}

export function isVaultProductHost(host: string | null | undefined): boolean {
  if (!host) return false;
  return host.split(":")[0].toLowerCase() === ESI_VAULT_HOST;
}

export function isIi1BrandPath(pathname: string): boolean {
  return (ESI_II1_BRAND_PATHS as readonly string[]).includes(pathname);
}

/** Production GoTrue host (AWS self-host). */
export const ESI_MAIN_SUPABASE_AUTH_URL = "https://auth.tryesi.com";

/** Leftover cloud project ref for jwt-compat refuse list (not a live host). */
export const ESI_MAIN_SUPABASE_REF = "etboiirlkvsrlfgwwsaj";

/** Hostnames that serve the Aba landing with OS light/dark (no marketing light lock). */
export const ESI_OS_FOLLOW_HOSTS = [
  "localhost",
  "127.0.0.1",
  "esi-test.vercel.app",
  "esi-main.vercel.app",
  ESI_MARKETING_HOST,
  "www.esixvv.com",
  "tryesi.com",
  "www.tryesi.com",
  ESI_II1_HOST,
  ESI_VAULT_HOST,
  ESI_DEV_PREVIEW_HOST,
  ESI_BETA_PREVIEW_HOST,
] as const;

/**
 * GoTrue redirect allow list (AWS self-host at auth.tryesi.com).
 * Keep in sync with `/opt/esi-supabase/.env` → `ADDITIONAL_REDIRECT_URLS_MAIN`
 * on `esi-supabase-test`, and with `scripts/sync-aws-gotrue-redirects.mjs`.
 */
export const ESI_AUTH_REDIRECT_WILDCARDS = [
  `${ESI_TEST_WEB_URL}/**`,
  `${ESI_DEV_PREVIEW_WEB_URL}/**`,
  "https://esi-main.vercel.app/**",
  `${ESI_MAIN_WEB_URL}/**`,
  "https://www.esixvv.com/**",
  "https://tryesi.com/**",
  "https://www.tryesi.com/**",
  `${ESI_II1_WEB_URL}/**`,
  `${ESI_VAULT_WEB_URL}/**`,
  `${ESI_BETA_PREVIEW_WEB_URL}/**`,
  "https://line.tryesi.com/**",
  "http://localhost:3000/**",
  "http://127.0.0.1:3000/**",
] as const;
