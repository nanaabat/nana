import { normalizeVerseMediaUrl } from "@/lib/vaultverse/verse-feed";

export function traceMediaUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const url = normalizeVerseMediaUrl(value);
  return url && (/^https?:\/\//i.test(url) || /^\/(?!\/)/.test(url)) ? url : null;
}

/** Keep every ancestor's ink separate from the original still. */
export function traceOverlayLayers(overlay?: Record<string, unknown>): string[] {
  const inherited = Array.isArray(overlay?.overlay_layers) ? overlay.overlay_layers : [];
  return [...new Set([...inherited, overlay?.overlay_url].map(traceMediaUrl).filter((s): s is string => Boolean(s)))];
}
