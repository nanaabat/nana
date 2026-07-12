import { LANDING_ANALYTICS_EVENT_SET } from "@/lib/analytics/landing-events";

const BLOCKED_PROP_KEYS = new Set([
  "email",
  "password",
  "token",
  "mesh",
  "geometry",
  "record_body",
  "ip",
  "ip_address",
  "user_agent",
]);

const ALLOWED_PROP_KEYS = new Set([
  "label",
  "href",
  "depth",
  "dwell_ms",
  "chapter",
  "bubble",
  "beat",
  "variant",
  "target",
  "from_section",
  "scroll_y",
]);

export function sanitizeLandingProps(props: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(props)) {
    const key = k.toLowerCase();
    if (BLOCKED_PROP_KEYS.has(key)) continue;
    if (!ALLOWED_PROP_KEYS.has(key)) continue;
    if (typeof v === "string" && v.length > 256) continue;
    if (typeof v === "number" && !Number.isFinite(v)) continue;
    out[k] = v;
  }
  return out;
}

export function isAllowedLandingEvent(event: string): boolean {
  return LANDING_ANALYTICS_EVENT_SET.has(event);
}

export function sanitizeReferrerHost(referrer: string | null | undefined): string | null {
  if (!referrer?.trim()) return null;
  try {
    const host = new URL(referrer).hostname.toLowerCase().slice(0, 128);
    if (!host || host.includes("@")) return null;
    return host;
  } catch {
    return null;
  }
}

export function sanitizeUtm(value: string | null | undefined, max = 64): string | null {
  const v = value?.trim();
  if (!v) return null;
  return v.replace(/[^\w.-]/g, "").slice(0, max) || null;
}

export function sanitizePath(path: string | null | undefined): string {
  const v = path?.trim() || "/";
  return v.slice(0, 512);
}

export function sanitizeSection(section: string | null | undefined): string | null {
  const v = section?.trim();
  if (!v) return null;
  return v.replace(/[^\w.-]/g, "").slice(0, 64) || null;
}

export function sanitizeTheme(theme: string | null | undefined): string | null {
  const v = theme?.trim().toLowerCase();
  if (v === "dark" || v === "light") return v;
  return null;
}

export function clampViewportWidth(width: number | null | undefined): number | null {
  if (width == null || !Number.isFinite(width)) return null;
  const w = Math.round(width);
  if (w < 0 || w > 10000) return null;
  return w;
}

type RateBucket = { count: number; resetAt: number };

const rateBuckets = new Map<string, RateBucket>();

/** Best-effort in-memory rate limit (per server instance). */
export function checkLandingRateLimit(key: string, maxPerMinute = 120): boolean {
  const now = Date.now();
  const bucket = rateBuckets.get(key);
  if (!bucket || now >= bucket.resetAt) {
    rateBuckets.set(key, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  if (bucket.count >= maxPerMinute) return false;
  bucket.count += 1;
  return true;
}

/**
 * Best-effort client IP for rate limits.
 * Prefer platform-controlled headers; do not trust leftmost XFF alone (spoofable off Vercel).
 */
export function clientIpKey(request: Request): string {
  const vercel = request.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim();
  if (vercel) return vercel.slice(0, 64);

  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp.slice(0, 64);

  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    // Rightmost hop is typically the trusted proxy edge when the chain is appended.
    const parts = forwarded.split(",").map((p) => p.trim()).filter(Boolean);
    const edge = parts[parts.length - 1];
    if (edge) return edge.slice(0, 64);
  }
  return "unknown";
}
