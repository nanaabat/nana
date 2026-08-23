import { sanitizeIi1Next } from "@/lib/ii1/post-auth";

/** Last II.I handle used on this computer (welcome-back). */
export const II1_HANDLE_COOKIE = "esi_ii1_handle";

/** Handle to apply after Sign up OAuth / magic link. */
export const II1_PENDING_HANDLE_COOKIE = "esi_ii1_pending_handle";

export const II1_HANDLE_MAX_AGE = 60 * 60 * 24 * 400;
export const II1_PENDING_HANDLE_MAX_AGE = 15 * 60;

export function sanitizeIi1Handle(raw: string | null | undefined): string | null {
  const h = (raw ?? "").replace(/^@+/g, "").trim().toLowerCase();
  if (h.length < 3 || h.length > 40) return null;
  if (!/^[a-z0-9][a-z0-9._-]*$/.test(h)) return null;
  return h;
}

export function isIi1AuthNext(path: string | null | undefined): boolean {
  if (!path) return false;
  const p = path.split("?")[0].replace(/\/+$/, "") || "/";
  if (p === "/explore" || p === "/welcome") return true;
  if (p.startsWith("/explore/")) return true;
  if (p === "/m" || p.startsWith("/m/")) return true;
  if (p === "/u" || p.startsWith("/u/")) return true;
  return p === "/ii.i" || p === "/II.I" || p === "/ii" || p === "/III";
}

/** After II.I auth: back to the post/profile they opened, or the feed. */
export function ii1AfterAuthPath(opts: {
  onboardingComplete: boolean;
  next: string;
}): string {
  const next = sanitizeIi1Next(opts.next);
  const raw = next.split("#")[0] ?? next;
  const path = raw.split("?")[0]?.replace(/\/+$/, "") || "/";
  const deep =
    isIi1AuthNext(next) &&
    path !== "/welcome" &&
    path !== "/ii.i" &&
    path !== "/II.I" &&
    path !== "/ii" &&
    path !== "/III";
  if (opts.onboardingComplete) {
    return deep ? next : "/explore";
  }
  if (deep) {
    const q = new URLSearchParams();
    q.set("next", next);
    return `/welcome?${q.toString()}`;
  }
  return "/welcome";
}
