import { ii1WelcomeHref } from "@/lib/ii1/welcome-href";

/** User-facing Fork label. One word, never "Fork vault". */
export const II1_FORK_LABEL = "Fork";

export function ii1ForkSignInHref(next = "/explore"): string {
  return ii1WelcomeHref({ tab: "signin", next });
}

export function canShowIi1Fork(opts: { isDemo: boolean; isOwn: boolean }): boolean {
  return !opts.isDemo && !opts.isOwn;
}

/** Media forks use caption `Fork of @handle` (see ii1-media-fork). */
export function isIi1MediaForkPost(caption: string | null | undefined): boolean {
  const c = (caption ?? "").trim();
  if (!c) return false;
  if (/^fork of @/i.test(c)) return true;
  return c.toLowerCase() === "fork";
}
