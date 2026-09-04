/** In-Line profile URL (not II.I /u). Opens Yours surface for a handle. */
export function lineProfileHref(handle: string | null | undefined): string {
  const h = String(handle || "")
    .replace(/^@+/, "")
    .trim();
  if (!h) return "/explore/line?surface=yours";
  return `/explore/line?surface=yours&handle=${encodeURIComponent(h)}`;
}

/** Main II.I / Main Ladder profile URL (not Line Yours). */
export function mainProfileHref(handle: string | null | undefined): string {
  const h = String(handle || "")
    .replace(/^@+/, "")
    .trim();
  if (!h) return "/explore/profile";
  return `/u/${encodeURIComponent(h)}`;
}

export function parseLineProfileHandle(raw: string | null | undefined): string | null {
  const h = String(raw || "")
    .replace(/^@+/, "")
    .trim();
  return h || null;
}

/**
 * Open a Line profile with history push so browser Back returns to the prior Line surface.
 * Prefer this over location.assign when already on /explore/line.
 */
export function pushLineProfile(handle: string | null | undefined): void {
  if (typeof window === "undefined") return;
  const href = lineProfileHref(handle);
  const next = new URL(href, window.location.origin);
  const cur = new URL(window.location.href);
  if (cur.pathname === next.pathname && cur.search === next.search) return;
  window.history.pushState({}, "", `${next.pathname}${next.search}${next.hash}`);
  window.dispatchEvent(new PopStateEvent("popstate"));
}
