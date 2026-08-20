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
