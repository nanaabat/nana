import { ESI_MAIN_WEB_URL } from "@/lib/config/public-hosts";

/**
 * Hosts that share production cookies / Site URL with tryesi.com.
 * OAuth redirectTo must match the host users continue on after auth.
 */
const PRODUCTION_ALIAS_HOSTS = new Set(["www.tryesi.com", "tryesi.com"]);

/**
 * Canonicalize www → apex for production so OAuth does not start on www
 * while Supabase Site URL (and error redirects) use tryesi.com.
 */
export function canonicalWebOrigin(origin: string): string {
  try {
    const url = new URL(origin);
    if (PRODUCTION_ALIAS_HOSTS.has(url.hostname.toLowerCase())) {
      return ESI_MAIN_WEB_URL;
    }
    return `${url.protocol}//${url.host}`;
  } catch {
    return origin.replace(/\/+$/, "");
  }
}
