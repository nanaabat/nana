/**
 * Routes YC reviewers and marketing visitors can open without a session.
 * Proxy must not treat these as APP_ROUTES; page-level gates may still limit writes.
 */

const EXACT = new Set([
  "/",
  "/yc/doud",
  "/meet-doud",
  "/become-a-doud",
  "/waitlist",
  "/take-back-your-time",
  "/welcome",
  "/login",
  "/signup",
  "/begin",
  "/joindoudcampus",
  "/docs",
  "/pricing",
  "/careers",
  "/about",
  "/beta-leads",
  "/download/desktop",
]);

const PREFIXES = [
  "/explore/discover",
  "/explore/search",
  "/explore/install",
  "/explore",
  "/u/",
  "/product/",
  "/joindoudcampus",
  "/docs/",
  "/api/explore/",
  "/api/rhino/setup/version",
  "/_next/",
  "/api/",
  "/favicon",
  "/icons/",
  "/auth/",
] as const;

/** Public II.I read surfaces (feed home, Chronicle reels, search, public profiles). */
export function isIi1PublicReadPath(pathname: string): boolean {
  const path = pathname.replace(/\/+$/, "") || "/";
  if (path === "/explore/discover" || path.startsWith("/explore/discover/")) return true;
  if (path === "/explore" || path.startsWith("/explore/search")) return true;
  if (path.startsWith("/explore/install")) return true;
  if (path.startsWith("/u/")) return true;
  return false;
}

export function isMarketingPublicPath(pathname: string): boolean {
  const path = pathname.replace(/\/+$/, "") || "/";
  if (EXACT.has(path)) return true;
  for (const prefix of PREFIXES) {
    if (prefix.endsWith("/")) {
      if (path.startsWith(prefix)) return true;
    } else if (path === prefix || path.startsWith(`${prefix}/`)) {
      return true;
    }
  }
  return isIi1PublicReadPath(path);
}

/** Unsigned vault.tryesi.com `/` shows public Chronicle (Doud Travel) instead of login. */
export function vaultAnonHomeRewritePath(): "/explore/discover" {
  return "/explore/discover";
}
