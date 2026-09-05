/** In-Line profile URL (not II.I /u). Opens Yours surface for a handle. */

const LINE_DEEP_KEYS = [
  "surface",
  "handle",
  "line",
  "peer",
  "vault",
  "chain",
  "drop",
] as const;

function cleanHandle(handle: string | null | undefined): string {
  return String(handle || "")
    .replace(/^@+/, "")
    .trim();
}

/**
 * Phone keep-alive shell stays on `/explore?tab=…`.
 * Path hops to `/explore/line` get rewritten and used to drop `handle=` (bug: username → Ladder).
 */
function preferPhoneShellHref(): boolean {
  if (typeof window === "undefined") return false;
  const path = window.location.pathname.replace(/\/$/, "") || "/";
  return path === "/explore";
}

/** In-Line profile URL (not II.I /u). Opens Yours surface for a handle. */
export function lineProfileHref(handle: string | null | undefined): string {
  const h = cleanHandle(handle);
  const q = new URLSearchParams();
  q.set("surface", "yours");
  if (h) q.set("handle", h);

  if (preferPhoneShellHref()) {
    q.set("tab", "line");
    return `/explore?${q.toString()}`;
  }

  return `/explore/line?${q.toString()}`;
}

/** Main II.I / Main Ladder profile URL (not Line Yours). */
export function mainProfileHref(handle: string | null | undefined): string {
  const h = cleanHandle(handle);
  if (!h) return "/explore/profile";
  return `/u/${encodeURIComponent(h)}`;
}

export function parseLineProfileHandle(raw: string | null | undefined): string | null {
  const h = cleanHandle(raw);
  return h || null;
}

/** Query keys Line deep-links need when the phone shell rewrites `/explore/line` → `/explore?tab=line`. */
export function lineDeepLinkSearchKeys(): readonly string[] {
  return LINE_DEEP_KEYS;
}

/**
 * Open a Line profile with history push so browser Back returns to the prior Line surface.
 * Prefer this over location.assign when already on Line / phone shell.
 *
 * Learning from X / IG / Snap: username stays in the same product room (Line),
 * never jumps to a different root profile (Main Ladder `/u` or Profile tab).
 */
export function pushLineProfile(handle: string | null | undefined): void {
  if (typeof window === "undefined") return;
  const href = lineProfileHref(handle);
  const next = new URL(href, window.location.origin);
  const cur = new URL(window.location.href);
  if (cur.pathname === next.pathname && cur.search === next.search) return;
  window.history.pushState({}, "", `${next.pathname}${next.search}${next.hash}`);
  const ev =
    typeof PopStateEvent !== "undefined"
      ? new PopStateEvent("popstate")
      : new Event("popstate");
  window.dispatchEvent(ev);
}
