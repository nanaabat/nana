/** Public Line permalink host (line.tryesi.com or ii.tryesi.com). */

const DEFAULT_LINE_ORIGIN = "https://line.tryesi.com";

function normalizeOrigin(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return DEFAULT_LINE_ORIGIN;
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) return trimmed.replace(/\/$/, "");
  return `https://${trimmed.replace(/\/$/, "")}`;
}

/** Server or client origin for Line permalinks. */
export function linePublicOrigin(): string {
  const env =
    (typeof process !== "undefined" ? process.env.NEXT_PUBLIC_LINE_DOMAIN : undefined) ??
    (typeof process !== "undefined" ? process.env.LINE_PUBLIC_DOMAIN : undefined);
  if (env?.trim()) return normalizeOrigin(env);
  if (typeof window !== "undefined") {
    const host = window.location.hostname;
    if (host === "localhost" || host === "127.0.0.1") {
      return window.location.origin;
    }
  }
  return DEFAULT_LINE_ORIGIN;
}

/** True when the configured host uses the short `/{id}` pattern. */
export function lineUsesShortPermalinks(origin?: string): boolean {
  const base = origin ?? linePublicOrigin();
  return /line\.tryesi\.com|ii\.tryesi\.com/i.test(base);
}
