import { jsonError } from "@/lib/api/http-error";
import { isDoudDeployment, isDoudServing } from "@/lib/config/doud-domain-env";
import { ESI_OS_FOLLOW_HOSTS } from "@/lib/config/esi-os-follow-hosts";
import {
  ESI_BETA_PREVIEW_HOST,
  ESI_DEV_PREVIEW_HOST,
} from "@/lib/config/public-hosts";
import { env } from "@/config/env";

const ESI_ALLOWED_HOSTS = new Set<string>([
  ...ESI_OS_FOLLOW_HOSTS,
  ESI_DEV_PREVIEW_HOST,
  ESI_BETA_PREVIEW_HOST,
  "esi-main.vercel.app",
]);

const DOUD_ALLOWED_HOSTS = new Set<string>([
  "localhost",
  "127.0.0.1",
  "wedoudin.com",
  "www.wedoudin.com",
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
  let requestHost = "";
  try {
    requestHost = new URL(request.url).hostname.toLowerCase();
  } catch {
    /* ignore */
  }
  const doud = isDoudServing(requestHost) || isDoudDeployment();
  const hosts = new Set<string>(doud ? DOUD_ALLOWED_HOSTS : ESI_ALLOWED_HOSTS);
  if (requestHost) hosts.add(requestHost);
  const appHost = hostFromUrl(env.NEXT_PUBLIC_APP_URL);
  if (appHost && (!doud || !/tryesi\.com|esixvv\.com/i.test(appHost))) hosts.add(appHost);
  return hosts;
}

function isAllowedHost(host: string | null, allowed: Set<string>, doud: boolean): boolean {
  if (!host) return false;
  if (allowed.has(host)) return true;
  if (doud) return false;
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
  let requestHost = "";
  try {
    requestHost = new URL(request.url).hostname.toLowerCase();
  } catch {
    /* ignore */
  }
  const doud = isDoudServing(requestHost) || isDoudDeployment();
  const originHost = hostFromUrl(request.headers.get("origin"));
  if (isAllowedHost(originHost, allowed, doud)) return null;

  const refererHost = hostFromUrl(request.headers.get("referer"));
  if (isAllowedHost(refererHost, allowed, doud)) return null;

  const site = request.headers.get("sec-fetch-site")?.toLowerCase();
  if (site === "same-origin") return null;

  return jsonError(request, 403, {
    code: "origin_forbidden",
    message: "Cross-site request blocked",
  });
}
