/**
 * Cutover switches for the move onto wedoudin.com.
 * Every reader falls back to today's production value.
 * Leave the env vars unset until the plan in
 * new/esi/docs/doud-domain-migration.md says that step is ready.
 * Setting one early changes live mail or session cookies.
 */

const DEFAULT_SHARED_AUTH_COOKIE_DOMAIN = ".tryesi.com";
const DEFAULT_PRODUCT_REPLY_TO = "admin@tryesi.com";
const DEFAULT_MEET_FROM = "ESI <admin@tryesi.com>";
const DEFAULT_CALENDAR_MAILBOX = "calendar@tryesi.com";

function clean(value: string | undefined): string {
  return (value ?? "").trim();
}

function isMailbox(value: string): boolean {
  return /^[^\s@]+@[^\s@]+$/.test(value);
}

/** Parent domain for the shared GoTrue cookie. Unset = `.tryesi.com`. */
export function sharedAuthCookieDomain(): string {
  const raw = clean(process.env.NEXT_PUBLIC_AUTH_COOKIE_DOMAIN).toLowerCase();
  if (raw.startsWith(".") && !raw.includes("@") && !raw.includes("/") && raw.length > 2) {
    return raw;
  }
  return DEFAULT_SHARED_AUTH_COOKIE_DOMAIN;
}

/**
 * True when a browser on `host` will store a cookie whose Domain is `domain`.
 * A Domain attribute for a different site is rejected, so callers must skip it.
 */
export function hostAcceptsCookieDomain(host: string, domain: string): boolean {
  const bare = host.split(":")[0].trim().toLowerCase();
  const parent = domain.replace(/^\./, "").toLowerCase();
  if (!bare || !parent) return false;
  return bare === parent || bare.endsWith(`.${parent}`);
}

/** Reply-To on product mail. Unset = admin@tryesi.com. Praise picks the Doud inbox. */
export function productReplyTo(): string {
  const raw = clean(process.env.ESI_EMAIL_REPLY_TO);
  if (isMailbox(raw)) return raw;
  return DEFAULT_PRODUCT_REPLY_TO;
}

/**
 * From header for Meet Doud mail, which does not use ESI_EMAIL_FROM.
 * Unset = `ESI <admin@tryesi.com>`.
 */
export function meetDoudFrom(): string {
  const raw = clean(process.env.DOUD_MEET_FROM);
  if (raw.includes("@") && !raw.includes("\n")) return raw;
  return DEFAULT_MEET_FROM;
}

/** ICS organizer mailbox. Unset = calendar@tryesi.com. */
export function calendarMailbox(): string {
  const raw = clean(process.env.ESI_CALENDAR_EMAIL);
  if (isMailbox(raw)) return raw;
  return DEFAULT_CALENDAR_MAILBOX;
}
