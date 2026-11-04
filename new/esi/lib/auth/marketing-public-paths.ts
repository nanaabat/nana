/**
 * Routes YC reviewers and marketing visitors can open without a session.
 * Proxy must not treat these as APP_ROUTES; page-level gates may still limit writes.
 */

const EXACT = new Set([
  "/",
  "/yc/doud",
  "/vault",
  "/meet-doud",
  "/become-a-doud",
  "/becoming-doud",
  "/sneak-peek",
  "/doudt-click",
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
  "/time-travel",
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

/**
 * Unsigned vault.tryesi.com `/` and `/projects` show this public vault index.
 * Chronicle stays on `/explore/discover`. This path never asks for a session.
 */
export function vaultAnonHomeRewritePath(): "/vault" {
  return "/vault";
}
