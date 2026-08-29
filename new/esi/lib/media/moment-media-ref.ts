/** Stored in DB as mm:{userId}/{momentId}/{filename}. Resolved via /api/moments/media. */

export const MOMENT_MEDIA_PREFIX = "mm:";

export function encodeMomentMediaRef(storagePath: string): string {
  return `${MOMENT_MEDIA_PREFIX}${storagePath}`;
}

export function isMomentMediaRef(url: string | undefined | null): url is string {
  return typeof url === "string" && url.startsWith(MOMENT_MEDIA_PREFIX);
}

export function decodeMomentMediaRef(ref: string): string {
  return ref.startsWith(MOMENT_MEDIA_PREFIX) ? ref.slice(MOMENT_MEDIA_PREFIX.length) : ref;
}

/** Browser-safe proxy URL for img/video src. */
export function momentMediaProxyUrl(storagePath: string): string {
  return `/api/moments/media?path=${encodeURIComponent(storagePath)}`;
}

/** Inline data: URLs (empty or payload) blow up Search JSON and Safari. */
export function isInlineDataMediaUrl(url: string | undefined | null): boolean {
  return typeof url === "string" && /^data:/i.test(url.trim());
}

/** Cover URLs that are safe to put on the Search grid and in the feed JSON. */
export function isSearchGridCoverUrl(url: string | undefined | null): boolean {
  if (typeof url !== "string") return false;
  const src = url.trim();
  if (!src || src === "about:blank") return false;
  if (isInlineDataMediaUrl(src)) return false;
  return true;
}

export function resolveMomentMediaRef(ref: string | undefined | null): string | undefined {
  if (!ref) return undefined;
  if (ref.startsWith("s3m:")) {
    return `/api/moments/media?path=${encodeURIComponent(ref)}`;
  }
  if (isMomentMediaRef(ref)) return momentMediaProxyUrl(decodeMomentMediaRef(ref));
  return ref;
}

export function resolveMomentMediaFields<T extends { url: string }>(slides: T[]): T[] {
  return slides.map((s) => ({ ...s, url: resolveMomentMediaRef(s.url) ?? s.url }));
}
