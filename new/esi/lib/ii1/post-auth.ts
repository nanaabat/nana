/** II.I post-auth destinations. Never marketing home or ESI workspace. */

const ESI_HOME_PATHS = new Set([
  "/",
  "/workspace",
  "/dashboard",
  "/home",
  "/begin",
  "/choose-plan",
  "/login",
  "/signup",
  "/pricing",
]);

/**
 * Safe in-app path after II.I sign-in / sign-up.
 * Deep links (`/m/...`, `/explore/...`) stay; ESI product homes become the feed.
 */
export function sanitizeIi1Next(path: string | null | undefined): string {
  const value = path?.trim() ?? "";
  if (!value.startsWith("/") || value.startsWith("//")) return "/explore";
  const bare = value.split(/[?#]/)[0]?.replace(/\/+$/, "") || "/";
  if (ESI_HOME_PATHS.has(bare)) return "/explore";
  if (bare === "/ii.i" || bare === "/II.I" || bare === "/ii" || bare === "/III") {
    return "/explore";
  }
  return value.startsWith("/") ? value : "/explore";
}

/**
 * After a browser session is established on /welcome:
 * bounce through /welcome so onboarding and sign-in/up stay one surface.
 * Welcome then sends finished profiles to the feed (or their deep link).
 */
export function ii1SessionContinueHref(next?: string | null): string {
  const safe = sanitizeIi1Next(next);
  if (safe === "/welcome" || safe.startsWith("/welcome?")) {
    return "/welcome?next=/explore";
  }
  const q = new URLSearchParams();
  q.set("next", safe);
  return `/welcome?${q.toString()}`;
}
