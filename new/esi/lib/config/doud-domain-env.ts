/**
 * Doud (wedoudin.com) and Esi (esixvv.com / tryesi.com) are separate deployments.
 * On the Doud host, or when NEXT_PUBLIC_SITE_MARK=doud or NEXT_PUBLIC_APP_URL
 * is a wedoudin host, missing values use wedoudin defaults.
 * A tryesi or esixvv value is not a Doud fallback.
 * The Esi deployment keeps today's tryesi defaults when its own env is unset.
 */

import { isDoudMarketingHost } from "@/lib/config/public-hosts";
import { isDoudVercelProject } from "@/lib/config/doud-vercel-project";

export const DOUD_APP_ORIGIN = "https://www.wedoudin.com";
export const DOUD_AUTH_URL = "https://auth.wedoudin.com";
export const DOUD_AUTH_COOKIE_DOMAIN = ".wedoudin.com";
export const DOUD_HELLO = "hello@wedoudin.com";
export const DOUD_EMAIL_FROM = `Doud <${DOUD_HELLO}>`;
export const DOUD_OOO_CORE_URL = "https://ooo.wedoudin.com";
export const DOUD_OOO_TEST_CORE_URL = "https://ooo-test.wedoudin.com";
export const DOUD_LINE_ORIGIN = "https://www.wedoudin.com";
export const DOUD_STRIPE_WEBHOOK_ORIGIN = "https://www.wedoudin.com";

const ESI_AUTH_COOKIE_DOMAIN = ".tryesi.com";
const ESI_REPLY_TO = "admin@tryesi.com";
const ESI_MEET_FROM = "ESI <admin@tryesi.com>";
const ESI_CALENDAR = "calendar@tryesi.com";
const ESI_AUTH_URL = "https://auth.tryesi.com";

function clean(value: string | undefined): string {
  return (value ?? "").trim();
}

export function isEsiTiedValue(value: string): boolean {
  return /tryesi\.com|esixvv\.com/i.test(value);
}

function isMailbox(value: string): boolean {
  return /^[^\s@]+@[^\s@]+$/.test(value);
}

/**
 * True for the Doud-only project.
 * doud-main's Vercel project id wins even if a copied Esi env still says esi.
 */
export function isDoudDeployment(): boolean {
  if (isDoudVercelProject()) return true;
  const mark = clean(process.env.NEXT_PUBLIC_SITE_MARK || process.env.SITE_MARK).toLowerCase();
  if (mark === "doud") return true;
  if (mark === "esi") return false;
  const app = clean(process.env.NEXT_PUBLIC_APP_URL);
  if (!app) return false;
  try {
    const host = new URL(app.includes("://") ? app : `https://${app}`).hostname;
    return isDoudMarketingHost(host);
  } catch {
    return /wedoudin\.com/i.test(app);
  }
}

/**
 * True when this response is Doud: the request host is wedoudin,
 * or the process is the Doud deployment and no other host was given.
 */
export function isDoudServing(host?: string | null): boolean {
  if (isDoudVercelProject()) return true;
  const bare = clean(host ?? "").split(":")[0].toLowerCase();
  if (bare && isDoudMarketingHost(bare)) return true;
  if (bare) return false;
  return isDoudDeployment();
}

function validCookieDomain(value: string): string {
  const raw = value.toLowerCase();
  if (raw.startsWith(".") && !raw.includes("@") && !raw.includes("/") && raw.length > 2) return raw;
  return "";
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

/** Parent domain for the auth cookie. Doud defaults to `.wedoudin.com`. */
export function sharedAuthCookieDomain(host?: string | null): string {
  const envDomain = validCookieDomain(clean(process.env.NEXT_PUBLIC_AUTH_COOKIE_DOMAIN));
  if (isDoudServing(host)) {
    if (envDomain && !isEsiTiedValue(envDomain) && (!host || hostAcceptsCookieDomain(host, envDomain))) {
      return envDomain;
    }
    return DOUD_AUTH_COOKIE_DOMAIN;
  }
  if (envDomain) return envDomain;
  return ESI_AUTH_COOKIE_DOMAIN;
}

/** Reply-To. Doud default is hello@wedoudin.com. */
export function productReplyTo(): string {
  const raw = clean(process.env.ESI_EMAIL_REPLY_TO);
  if (isDoudDeployment()) {
    if (isMailbox(raw) && !isEsiTiedValue(raw)) return raw;
    return DOUD_HELLO;
  }
  if (isMailbox(raw)) return raw;
  return ESI_REPLY_TO;
}

/** From header. Doud default is `Doud <hello@wedoudin.com>`. Esi stays env-only. */
export function productFromAddress(): string {
  const raw = clean(process.env.ESI_EMAIL_FROM);
  if (isDoudDeployment()) {
    if (raw.includes("@") && !raw.includes("\n") && !isEsiTiedValue(raw)) return raw;
    return DOUD_EMAIL_FROM;
  }
  return raw;
}

/**
 * From header for Meet Doud mail, which does not use ESI_EMAIL_FROM.
 * Doud default is `Doud <hello@wedoudin.com>`.
 */
export function meetDoudFrom(): string {
  const raw = clean(process.env.DOUD_MEET_FROM);
  if (isDoudDeployment()) {
    if (raw.includes("@") && !raw.includes("\n") && !isEsiTiedValue(raw)) return raw;
    return DOUD_EMAIL_FROM;
  }
  if (raw.includes("@") && !raw.includes("\n")) return raw;
  return ESI_MEET_FROM;
}

/** ICS organizer mailbox. Doud default is hello@wedoudin.com. */
export function calendarMailbox(): string {
  const raw = clean(process.env.ESI_CALENDAR_EMAIL);
  if (isDoudDeployment()) {
    if (isMailbox(raw) && !isEsiTiedValue(raw)) return raw;
    return DOUD_HELLO;
  }
  if (isMailbox(raw)) return raw;
  return ESI_CALENDAR;
}

export function mailboxDomain(address: string): string {
  const at = address.lastIndexOf("@");
  if (at < 0) return isDoudDeployment() ? "wedoudin.com" : "tryesi.com";
  return address.slice(at + 1).replace(/[>\s].*$/, "");
}

/** Public app origin. Doud default is https://www.wedoudin.com. */
export function appOriginForSite(raw?: string | null): string {
  const value = clean(raw ?? process.env.NEXT_PUBLIC_APP_URL);
  if (isDoudDeployment() || (value && /wedoudin\.com/i.test(value))) {
    if (value && !isEsiTiedValue(value)) {
      try {
        const url = new URL(value.includes("://") ? value : `https://${value}`);
        return `${url.protocol}//${url.host}`;
      } catch {
        /* use the Doud default */
      }
    }
    return DOUD_APP_ORIGIN;
  }
  return value;
}

/** GoTrue URL. Doud default is https://auth.wedoudin.com, never auth.tryesi.com. */
export function supabaseUrlForHost(host?: string | null): string {
  const raw = clean(process.env.NEXT_PUBLIC_SUPABASE_URL).replace(/\/$/, "");
  if (isDoudServing(host)) {
    if (raw && !isEsiTiedValue(raw)) return raw;
    return DOUD_AUTH_URL;
  }
  if (raw) return raw;
  return ESI_AUTH_URL;
}

/** OOO Core. Doud default is https://ooo.wedoudin.com (test: ooo-test). */
export function oooCoreUrlForSite(tier: "test" | "main" = "main"): string {
  const raw = clean(process.env.ESI_OOO_CORE_URL || process.env.NEXT_PUBLIC_ESI_OOO_CORE_URL).replace(/\/$/, "");
  if (isDoudDeployment()) {
    if (raw && !isEsiTiedValue(raw)) return raw;
    return tier === "test" ? DOUD_OOO_TEST_CORE_URL : DOUD_OOO_CORE_URL;
  }
  return raw;
}

/** Line permalink origin. Doud default is the wedoudin site, not a tryesi host. */
export function lineOriginForSite(): string {
  const raw = clean(process.env.NEXT_PUBLIC_LINE_DOMAIN || process.env.LINE_PUBLIC_DOMAIN);
  if (isDoudDeployment()) {
    if (raw && !isEsiTiedValue(raw)) {
      if (raw.startsWith("http://") || raw.startsWith("https://")) return raw.replace(/\/$/, "");
      return `https://${raw.replace(/\/$/, "")}`;
    }
    return DOUD_LINE_ORIGIN;
  }
  return raw;
}

/**
 * Stripe webhook origin. Doud events post to www.wedoudin.com.
 * The Esi exception that keeps /api/billing/webhooks/stripe on tryesi.com stays for that host.
 */
export function stripeWebhookOrigin(): string {
  const raw = clean(process.env.STRIPE_WEBHOOK_ORIGIN).replace(/\/$/, "");
  if (isDoudDeployment()) {
    if (raw && !isEsiTiedValue(raw)) return raw;
    return DOUD_STRIPE_WEBHOOK_ORIGIN;
  }
  if (raw) return raw;
  return "https://tryesi.com";
}

export function stripeWebhookUrl(): string {
  return `${stripeWebhookOrigin()}/api/billing/webhooks/stripe`;
}
