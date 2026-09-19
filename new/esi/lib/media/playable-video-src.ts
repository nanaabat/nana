/**
 * Phone <video> cannot play bytes buffered through the Next preview route
 * (Vercel Hobby payload cap, no byte-range). Ask the API for a signed play URL.
 */
export function withPlayableVideoHint(src: string): string | null {
  const raw = String(src || "").trim();
  if (!raw || raw.startsWith("blob:") || raw.startsWith("data:")) return null;
  try {
    const u = /^https?:\/\//i.test(raw) ? new URL(raw) : new URL(raw, "https://tryesi.local");
    if (!u.pathname.startsWith("/api/")) return null;
    if (
      !u.pathname.includes("/viewcard/preview") &&
      !u.pathname.includes("/moments/media")
    ) {
      return null;
    }
    u.searchParams.set("play", "1");
    return `${u.pathname}${u.search}`;
  } catch {
    return null;
  }
}
