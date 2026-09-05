/**
 * Shared Chronicle / vault open: honor `?state=` (and #state- ids) instead of
 * always jumping to the latest tip.
 */

export function parseChronicleShareStateId(raw?: string | null): string | null {
  const value = String(raw || "").trim();
  if (!value) return null;
  const hashed = value.match(/^#state-(.+)$/i);
  const id = (hashed?.[1] ?? value).trim();
  return id || null;
}

export function indexChronicleFrameByState(
  frames: Array<{ stateId?: string | null; oooEventId?: string | null }>,
  stateId?: string | null,
): number {
  const fallback = Math.max(0, frames.length - 1);
  const tip = parseChronicleShareStateId(stateId);
  if (!tip || frames.length === 0) return fallback;
  const idx = frames.findIndex((frame) => {
    return (
      String(frame.stateId || "").trim() === tip ||
      String(frame.oooEventId || "").trim() === tip
    );
  });
  return idx >= 0 ? idx : fallback;
}

export function vaultChronicleOgImagePath(input: {
  handle: string;
  slug?: string | null;
  vaultId?: string | null;
  stateId?: string | null;
}): string {
  const handle = String(input.handle || "")
    .replace(/^@/, "")
    .trim();
  const slug = String(input.slug || "")
    .trim()
    .toLowerCase();
  const vaultId = String(input.vaultId || "").trim();
  const path =
    handle && slug
      ? `/u/${encodeURIComponent(handle)}/${encodeURIComponent(slug)}/opengraph-image`
      : handle && vaultId
        ? `/u/${encodeURIComponent(handle)}/vaults/${encodeURIComponent(vaultId)}/opengraph-image`
        : "/opengraph-image";
  const state = parseChronicleShareStateId(input.stateId);
  return state ? `${path}?state=${encodeURIComponent(state)}` : path;
}

/** ImageResponse can fetch http(s) or same-origin paths. Skip video stills. */
export function absoluteChronicleOgStillUrl(
  previewUrl: string | null | undefined,
  origin: string,
): string | null {
  const raw = String(previewUrl || "").trim();
  if (!raw) return null;
  const lower = raw.toLowerCase();
  if (/\.(mp4|mov|webm|m4v|m3u8)(\?|#|$)/.test(lower) || lower.includes("video%2f")) {
    return null;
  }
  if (raw.startsWith("http://") || raw.startsWith("https://")) return raw;
  const base = origin.replace(/\/$/, "");
  return raw.startsWith("/") ? `${base}${raw}` : `${base}/${raw}`;
}
