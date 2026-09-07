/**
 * Canonical public web URLs used for theme routing, auth allowlists, and CI smoke checks.
 * Production beta ships on tryesi.com; esi-main.vercel.app stays as a Vercel alias.
 */

export const ESI_TEST_WEB_URL = "https://esi-test.vercel.app";

/** Opaque developer stage host (esi-test) not linked publicly; see docs/RELEASE_STAGES.md */
export const ESI_DEV_PREVIEW_HOST = "m7k9n2.tryesi.com";

export const ESI_DEV_PREVIEW_WEB_URL = `https://${ESI_DEV_PREVIEW_HOST}`;

/** Primary production URL (custom domain). */
export const ESI_MAIN_WEB_URL = "https://tryesi.com";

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
 * Vault phone home host (Verse / Vaurs / Vaultverse / Vault dock).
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
  `${ESI_II1_WEB_URL}/**`,
  `${ESI_VAULT_WEB_URL}/**`,
  `${ESI_BETA_PREVIEW_WEB_URL}/**`,
  "https://www.tryesi.com/**",
  "https://line.tryesi.com/**",
  "http://localhost:3000/**",
  "http://127.0.0.1:3000/**",
] as const;
