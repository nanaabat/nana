/**
 * Choice for cookies that store site data on the public marketing hosts.
 * Stored in the first-party cookie `esi-site-data` (`accepted` or `declined`).
 * The cookie is the memory of the choice. It is not a tracker.
 * Until the value is `accepted`, analytics visitor cookie `esi_vid` stays off
 * on those hosts. Theme and sign-in cookies are essential and stay.
 */

export const SITE_DATA_COOKIE = "esi-site-data";
export const SITE_DATA_ACCEPTED = "accepted";
export const SITE_DATA_DECLINED = "declined";
export const SITE_DATA_MAX_AGE_SECONDS = 60 * 60 * 24 * 365;
export const SITE_DATA_CHOICE_EVENT = "esi-site-data-choice";

/** Non-essential analytics visitor id. Set only after Accept on notice hosts. */
export const ANALYTICS_VISITOR_COOKIE = "esi_vid";

const NANA_ABA_TURKSON_HOSTS = new Set(["nanaabaturkson.com", "www.nanaabaturkson.com"]);

export type SiteDataChoice = typeof SITE_DATA_ACCEPTED | typeof SITE_DATA_DECLINED;

export function hostFromHeaders(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const host = forwarded || headers.get("host")?.trim() || "";
  return host.split(":")[0].toLowerCase();
}

export function isCookieNoticeHost(host: string | null | undefined): boolean {
  if (!host) return false;
  const name = host.split(":")[0].toLowerCase();
  if (name === "wedoudin.com" || name === "www.wedoudin.com" || name === "esixvv.com") {
    return true;
  }
  return NANA_ABA_TURKSON_HOSTS.has(name);
}

export function normalizeSiteDataChoice(value: string | null | undefined): SiteDataChoice | null {
  if (value === SITE_DATA_ACCEPTED || value === SITE_DATA_DECLINED) return value;
  return null;
}

/** Notice hosts record analytics only after Accept. Every other host is unchanged. */
export function siteDataAnalyticsAllowed(
  host: string | null | undefined,
  choice: string | null | undefined,
): boolean {
  if (!isCookieNoticeHost(host)) return true;
  return normalizeSiteDataChoice(choice) === SITE_DATA_ACCEPTED;
}

export function readSiteDataChoice(cookieHeader: string | null | undefined): SiteDataChoice | null {
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(";")) {
    const [rawName, ...rest] = part.trim().split("=");
    if (rawName !== SITE_DATA_COOKIE) continue;
    const value = decodeURIComponent(rest.join("="));
    return normalizeSiteDataChoice(value);
  }
  return null;
}

export function siteDataCookieAssignment(choice: SiteDataChoice, secure: boolean): string {
  const secureAttr = secure ? "; Secure" : "";
  return `${SITE_DATA_COOKIE}=${choice}; Path=/; Max-Age=${SITE_DATA_MAX_AGE_SECONDS}; SameSite=Lax${secureAttr}`;
}
