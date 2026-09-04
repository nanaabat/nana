/** In-Line profile URL (not II.I /u). Opens Yours surface for a handle. */
export function lineProfileHref(handle: string | null | undefined): string {
  const h = String(handle || "")
    .replace(/^@+/, "")
    .trim();
  if (!h) return "/explore/line?surface=yours";
  return `/explore/line?surface=yours&handle=${encodeURIComponent(h)}`;
}

export function parseLineProfileHandle(raw: string | null | undefined): string | null {
  const h = String(raw || "")
    .replace(/^@+/, "")
    .trim();
  return h || null;
}
