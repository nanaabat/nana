/** Shared II.I engagement rail rules (IG order + vault verbs). */

/** Soft public counts: hide zeros, abbreviate large numbers. */
export function formatSoftCount(n: number | null | undefined): string | null {
  if (n == null || n <= 0) return null;
  if (n < 1000) return String(n);
  if (n < 1_000_000) {
    const k = n / 1000;
    const rounded = k >= 10 ? Math.round(k) : Math.round(k * 10) / 10;
    return `${String(rounded).replace(/\.0$/, "")}K`;
  }
  const m = n / 1_000_000;
  const rounded = m >= 10 ? Math.round(m) : Math.round(m * 10) / 10;
  return `${String(rounded).replace(/\.0$/, "")}M`;
}

/**
 * Soft count for rails. Positive totals always show (including on own posts)
 * so existing Love / OMG reactions are visible before you react.
 * `hideCount` is retained for call sites but no longer hides non-zero counts.
 */
export function softRailCount(
  n: number | null | undefined,
  _opts?: { hideCount?: boolean },
): string | null {
  return formatSoftCount(n);
}

/** Return path after login: same post / same URL when possible. */
export function engagementLoginHref(next?: string | null): string {
  if (typeof window === "undefined") {
    const path = (next || "/explore").trim() || "/explore";
    return `/login?next=${encodeURIComponent(path)}`;
  }
  const path =
    (next && next.trim()) ||
    `${window.location.pathname}${window.location.search}${window.location.hash}` ||
    "/explore";
  return `/login?next=${encodeURIComponent(path)}`;
}

/** If signed out, send to login then back. Returns false when blocked. */
export function requireEngagementSignedIn(
  signedIn: boolean,
  next?: string | null,
): boolean {
  if (signedIn) return true;
  if (typeof window !== "undefined") {
    window.location.href = engagementLoginHref(next);
  }
  return false;
}

/** Canonical rail order (left cluster). Save sits alone on the right. */
export const II1_ENGAGEMENT_RAIL_ORDER = [
  "love",
  "comment",
  "repost",
  "send",
  "fork",
  "zip",
] as const;

export type Ii1EngagementRailVerb =
  | (typeof II1_ENGAGEMENT_RAIL_ORDER)[number]
  | "save"
  | "share"
  | "join";
