import { ESI_MAIN_WEB_URL } from "@/lib/config/public-hosts";

/**
 * Marketing hosts that sign in on esixvv.com.
 * ii.tryesi.com and vault.tryesi.com stay on their own hosts.
 */
const PRODUCTION_ALIAS_HOSTS = new Set([
  "esixvv.com",
  "www.esixvv.com",
  "www.tryesi.com",
  "tryesi.com",
]);

/**
 * Canonicalize marketing hosts to esixvv.com so OAuth starts on the Site URL.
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
