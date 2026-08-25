import { resolveMomentMediaRef } from "@/lib/media/moment-media-ref";

/** Reject base64 data URLs (Safari OOM when SSR/hydrate repeats them). */
export function isDataAvatarUrl(url: string | null | undefined): boolean {
  return typeof url === "string" && /^data:/i.test(url.trim());
}

/**
 * Browser-safe avatar src: drop data: URLs, resolve s3m:/mm: via media proxy.
 * Returns null when there is nothing safe to render.
 */
export function sanitizeAvatarUrl(url: string | null | undefined): string | null {
  if (url == null) return null;
  const trimmed = String(url).trim();
  if (!trimmed || isDataAvatarUrl(trimmed)) return null;
  return resolveMomentMediaRef(trimmed) ?? trimmed;
}
