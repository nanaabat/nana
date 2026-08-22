/** II.I welcome URLs for guests who followed a post or feed link. */

export type Ii1WelcomeTab = "signin" | "signup";

export function sanitizeIi1Next(path: string | null | undefined): string {
  const value = path?.trim() ?? "";
  if (!value.startsWith("/") || value.startsWith("//")) return "/explore";
  return value;
}

export function ii1WelcomeHref(opts?: {
  tab?: Ii1WelcomeTab;
  next?: string | null;
}): string {
  const tab = opts?.tab ?? "signin";
  const next = sanitizeIi1Next(opts?.next);
  const q = new URLSearchParams();
  q.set("tab", tab);
  q.set("next", next);
  return `/welcome?${q.toString()}`;
}

export function goIi1Welcome(opts?: { tab?: Ii1WelcomeTab; next?: string | null }): void {
  if (typeof window === "undefined") return;
  window.location.href = ii1WelcomeHref(opts);
}

/** False when the viewer must Sign in or Sign up. Sends them to welcome, then back to `next`. */
export function requireIi1Account(
  signedIn: boolean,
  next?: string | null,
  tab: Ii1WelcomeTab = "signin",
): boolean {
  if (signedIn) return true;
  goIi1Welcome({ tab, next });
  return false;
}
