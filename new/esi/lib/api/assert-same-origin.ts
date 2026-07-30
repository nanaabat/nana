import { jsonError } from "@/lib/api/http-error";
import {
  ESI_BETA_PREVIEW_HOST,
  ESI_DEV_PREVIEW_HOST,
  ESI_OS_FOLLOW_HOSTS,
} from "@/lib/config/public-hosts";
import { env } from "@/config/env";

const EXTRA_ALLOWED_HOSTS = new Set<string>([
  ...ESI_OS_FOLLOW_HOSTS,
  ESI_DEV_PREVIEW_HOST,
  ESI_BETA_PREVIEW_HOST,
  "esi-main.vercel.app",
]);

function hostFromUrl(raw: string | null | undefined): string | null {
  if (!raw?.trim()) return null;
  try {
    return new URL(raw).hostname.toLowerCase();
  } catch {
    return null;
  }
}

function allowedHostsForRequest(request: Request): Set<string> {
  const hosts = new Set<string>(EXTRA_ALLOWED_HOSTS);
  try {
    hosts.add(new URL(request.url).hostname.toLowerCase());
  } catch {
    /* ignore */
  }
  const appHost = hostFromUrl(env.NEXT_PUBLIC_APP_URL);
  if (appHost) hosts.add(appHost);
  return hosts;
}

function isAllowedHost(host: string | null, allowed: Set<string>): boolean {
  if (!host) return false;
  if (allowed.has(host)) return true;
  // Vercel preview aliases for this repo
  if (host.startsWith("esi-test-git-") || host.startsWith("esi-main-git-")) return true;
  return false;
}

/**
 * Reject cross-site cookie-session mutates (CSRF defense in depth).
 * Bearer-authenticated clients (desktop / CAD) are exempt: browsers cannot set
 * Authorization on a simple cross-site form POST.
 *
 * Returns a 403 Response when the request should be blocked, otherwise null.
 */
export function assertSameOrigin(request: Request): Response | null {
  const auth = request.headers.get("authorization")?.trim() ?? "";
  if (/^bearer\s+\S{16,}/i.test(auth)) {
    return null;
  }

  const allowed = allowedHostsForRequest(request);
  const originHost = hostFromUrl(request.headers.get("origin"));
  if (isAllowedHost(originHost, allowed)) return null;

  const refererHost = hostFromUrl(request.headers.get("referer"));
  if (isAllowedHost(refererHost, allowed)) return null;

  const site = request.headers.get("sec-fetch-site")?.toLowerCase();
  if (site === "same-origin") return null;

  return jsonError(request, 403, {
    code: "origin_forbidden",
    message: "Cross-site request blocked",
  });
}
