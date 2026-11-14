/**
 * Canonical public web URLs used for theme routing, auth allowlists, and CI smoke checks.
 * esixvv.com is ESI. wedoudin.com is the Doud experience.
 * tryesi.com and www.tryesi.com 308 to esixvv.com.
 * vault.tryesi.com, ii.tryesi.com, and legacy.tryesi.com stay on those hosts.
 * esi-main.vercel.app stays as a Vercel alias.
 */

export const ESI_TEST_WEB_URL = "https://esi-test.vercel.app";

/** Opaque developer stage host (esi-test) not linked publicly; see docs/RELEASE_STAGES.md */
export const ESI_DEV_PREVIEW_HOST = "m7k9n2.tryesi.com";

export const ESI_DEV_PREVIEW_WEB_URL = `https://${ESI_DEV_PREVIEW_HOST}`;

/** ESI host. tryesi.com and www.tryesi.com permanently redirect here. */
export const ESI_MARKETING_HOST = "esixvv.com";

/** Primary ESI URL. */
export const ESI_MAIN_WEB_URL = `https://${ESI_MARKETING_HOST}`;

/** Doud experience. The current Doud homepage ships here, not on esixvv.com. */
export const DOUD_MARKETING_HOST = "wedoudin.com";

export const DOUD_MARKETING_WEB_URL = `https://${DOUD_MARKETING_HOST}`;

/**
 * ESI control that used to say Time Travel.
 * This href is the destination. It does not stay on esixvv.com.
 */
export const ESI_DOUD_IT_HREF = "https://wedoudin.com";

export const ESI_INSTAGRAM_HREF = "https://instagram.com/esixvv";
export const ESI_X_HREF = "https://x.com/esixvv";

const DOUD_SITE_HOSTS = new Set(["wedoudin.com", "www.wedoudin.com"]);

/** Paths that belong to the Doud experience and must open on wedoudin.com. */
const DOUD_EXPERIENCE_PREFIXES = [
  "/sneak-peek",
  "/doudt-click",
  "/becoming-doud",
  "/yc/doud",
  "/waitlist",
  "/meet-doud",
  "/joindoudcampus",
] as const;

export function isDoudMarketingHost(host: string | null | undefined): boolean {
  if (!host) return false;
  return DOUD_SITE_HOSTS.has(host.split(":")[0].toLowerCase());
}

export function isEsiMarketingHost(host: string | null | undefined): boolean {
  if (!host) return false;
  return host.split(":")[0].toLowerCase() === ESI_MARKETING_HOST;
}

/**
 * Public site mark. The host decides it. The route does not.
 * Null leaves ii, vault, legacy, and every other host on their current mark.
 */
export function marketingSiteMark(host: string | null | undefined): "doud" | "esi" | null {
  if (isDoudMarketingHost(host)) return "doud";
  if (!host) return null;
  const name = host.split(":")[0].toLowerCase();
  if (name === ESI_MARKETING_HOST || name === `www.${ESI_MARKETING_HOST}`) return "esi";
  return null;
}

/**
 * Personal page for Nana Aba Turkson.
 * This host is not ESI and not Doud. It is intentionally absent from
 * ESI_AUTH_REDIRECT_WILDCARDS, ESI_OS_FOLLOW_HOSTS, and the marketing redirects.
 */
export const NANA_ABA_TURKSON_HOST = "nanaabaturkson.com";

const NANA_ABA_TURKSON_HOSTS = new Set([
  NANA_ABA_TURKSON_HOST,
  `www.${NANA_ABA_TURKSON_HOST}`,
]);

export function isNanaAbaTurksonHost(host: string | null | undefined): boolean {
  if (!host) return false;
  return NANA_ABA_TURKSON_HOSTS.has(host.split(":")[0].toLowerCase());
}

/** www 308s to the apex. It does not go to esixvv.com or wedoudin.com. */
export function nanaAbaTurksonWwwRedirectUrl(input: URL): URL | null {
  const host = input.hostname.split(":")[0].toLowerCase();
  if (host !== `www.${NANA_ABA_TURKSON_HOST}`) return null;
  const next = new URL(input.toString());
  next.protocol = "https:";
  next.hostname = NANA_ABA_TURKSON_HOST;
  next.port = "";
  return next;
}

const NANA_ABA_TURKSON_ARCHIVE_ROOTS = new Set([
  "/",
  "/work",
  "/research",
  "/writing",
  "/features",
  "/about",
]);

const NANA_ARCHIVE_SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * Archive routes on the personal host.
 * Product, auth, and unknown paths are not included.
 */
export function nanaAbaTurksonArchivePath(pathname: string): string | null {
  const bare = pathname.replace(/\/+$/, "") || "/";
  if (NANA_ABA_TURKSON_ARCHIVE_ROOTS.has(bare)) return bare;
  const nested = bare.match(/^\/(work|writing)\/([^/]+)$/);
  if (!nested || !NANA_ARCHIVE_SLUG.test(nested[2])) return null;
  return bare;
}

/**
 * Product and auth paths 308 to the apex.
 * A query string on an archive path 308s to that path with the query removed,
 * so an auth error cannot stay on the personal host.
 */
export function nanaAbaTurksonOnlyPageUrl(input: URL): URL | null {
  const host = input.hostname.split(":")[0].toLowerCase();
  if (host !== NANA_ABA_TURKSON_HOST) return null;
  const archive = nanaAbaTurksonArchivePath(input.pathname);
  if (archive && input.search === "") return null;
  if (archive) {
    return new URL(`https://${NANA_ABA_TURKSON_HOST}${archive === "/" ? "/" : archive}`);
  }
  return new URL(`https://${NANA_ABA_TURKSON_HOST}/`);
}

function isDoudExperiencePath(pathname: string): boolean {
  return DOUD_EXPERIENCE_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

/**
 * Doud pages requested on the ESI host open on wedoudin.com.
 * tryesi.com is not handled here. It 308s to esixvv.com first.
 */
export function doudExperienceRedirectUrl(input: URL): URL | null {
  const host = input.hostname.split(":")[0].toLowerCase();
  if (host !== ESI_MARKETING_HOST && host !== "www.esixvv.com") return null;
  if (!isDoudExperiencePath(input.pathname)) return null;
  const next = new URL(input.toString());
  next.protocol = "https:";
  next.hostname = DOUD_MARKETING_HOST;
  next.port = "";
  return next;
}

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
  DOUD_MARKETING_HOST,
  "www.wedoudin.com",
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
  `${DOUD_MARKETING_WEB_URL}/**`,
  "https://www.wedoudin.com/**",
  "https://tryesi.com/**",
  "https://www.tryesi.com/**",
  `${ESI_II1_WEB_URL}/**`,
  `${ESI_VAULT_WEB_URL}/**`,
  `${ESI_BETA_PREVIEW_WEB_URL}/**`,
  "https://line.tryesi.com/**",
  "http://localhost:3000/**",
  "http://127.0.0.1:3000/**",
] as const;
