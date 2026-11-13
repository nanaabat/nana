import { ESI_MAIN_WEB_URL } from "@/lib/config/public-hosts";

/**
 * Hosts that 308 to esixvv.com. Their sign-in must finish on esixvv.com.
 * wedoudin.com, ii.tryesi.com, vault.tryesi.com, and legacy.tryesi.com
 * are not in this set. Each of those stays on the host the visitor opened.
 */
const ESI_APEX_ALIAS_HOSTS = new Set([
  "esixvv.com",
  "www.esixvv.com",
  "www.tryesi.com",
  "tryesi.com",
]);

/**
 * Return origin for email and Google sign-in.
 * tryesi.com and the www aliases that 308 to esixvv.com finish there.
 * Every other host, including wedoudin.com, ii, vault, preview, and localhost, stays itself.
 */
export function canonicalWebOrigin(origin: string): string {
  try {
    const url = new URL(origin);
    const host = url.hostname.toLowerCase();
    if (ESI_APEX_ALIAS_HOSTS.has(host)) {
      return ESI_MAIN_WEB_URL;
    }
    const port = url.port;
    const dropDefaultPort =
      (url.protocol === "https:" && port === "443") ||
      (url.protocol === "http:" && port === "80");
    return `${url.protocol}//${host}${port && !dropDefaultPort ? `:${port}` : ""}`;
  } catch {
    return origin.replace(/\/+$/, "");
  }
}

function headerValue(headers: Headers, name: string): string {
  return headers.get(name)?.split(",")[0]?.trim() ?? "";
}

/**
 * Host the browser is on. x-forwarded-host wins over request.url so a
 * shared deployment does not send every sign-in back to NEXT_PUBLIC_APP_URL.
 */
export function authReturnOrigin(input: {
  headers: Headers;
  url?: string | null;
}): string {
  const forwardedHost = headerValue(input.headers, "x-forwarded-host");
  const hostHeader = headerValue(input.headers, "host");
  const host = forwardedHost || hostHeader;
  if (host && !/[\s/\\]/.test(host)) {
    const bare = host.split(":")[0].toLowerCase();
    const forwardedProto = headerValue(input.headers, "x-forwarded-proto");
    const proto =
      forwardedProto === "http" || forwardedProto === "https"
        ? forwardedProto
        : bare === "localhost" || bare === "127.0.0.1"
          ? "http"
          : "https";
    return canonicalWebOrigin(`${proto}://${host}`);
  }
  if (input.url) {
    try {
      return canonicalWebOrigin(new URL(input.url).origin);
    } catch {
      /* request url was not absolute */
    }
  }
  return ESI_MAIN_WEB_URL;
}
