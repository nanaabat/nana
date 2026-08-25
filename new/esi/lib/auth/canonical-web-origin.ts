import { ESI_MAIN_WEB_URL } from "@/lib/config/public-hosts";

/**
 * Hosts that alias to tryesi.com for OAuth. ii.tryesi.com stays on its own host.
 */
const PRODUCTION_ALIAS_HOSTS = new Set(["www.tryesi.com", "tryesi.com"]);

/**
 * Canonicalize www to apex for production so OAuth does not start on www
 * while GoTrue Site URL (and error redirects) use tryesi.com.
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
