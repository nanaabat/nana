import { isDoudDeployment, lineOriginForSite } from "@/lib/config/doud-domain-env";
import { ESI_MAIN_WEB_URL } from "@/lib/config/public-hosts";

/**
 * Public Line permalink host.
 * Default: tryesi.com app paths (`/explore/line/l/{id}`).
 * Optional: set NEXT_PUBLIC_LINE_DOMAIN to a short-path host (e.g. line.tryesi.com)
 * once DNS + Vercel alias are configured.
 */

const DEFAULT_LINE_ORIGIN = ESI_MAIN_WEB_URL;

function normalizeOrigin(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return DEFAULT_LINE_ORIGIN;
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) return trimmed.replace(/\/$/, "");
  return `https://${trimmed.replace(/\/$/, "")}`;
}

/** Server or client origin for Line permalinks. */
export function linePublicOrigin(): string {
  const doudOrigin = lineOriginForSite();
  if (isDoudDeployment()) return doudOrigin || "https://www.wedoudin.com";
  const env =
    (typeof process !== "undefined" ? process.env.NEXT_PUBLIC_LINE_DOMAIN : undefined) ??
    (typeof process !== "undefined" ? process.env.LINE_PUBLIC_DOMAIN : undefined);
  if (env?.trim()) return normalizeOrigin(env);
  if (typeof window !== "undefined") {
    return window.location.origin;
  }
  const siteUrl =
    typeof process !== "undefined" ? process.env.NEXT_PUBLIC_SITE_URL?.trim() : undefined;
  if (siteUrl) return normalizeOrigin(siteUrl);
  return DEFAULT_LINE_ORIGIN;
}

/**
 * True when the configured host uses the short `/{id}` pattern.
 * line.tryesi.com and line.wedoudin.com use that route. ii.tryesi.com uses app paths
 * (`/explore/line/l/{id}`); a bare `/{uuid}` 404s and Instagram blocks the share.
 */
export function lineUsesShortPermalinks(origin?: string): boolean {
  const base = origin ?? linePublicOrigin();
  return /line\.(tryesi|wedoudin)\.com/i.test(base);
}
