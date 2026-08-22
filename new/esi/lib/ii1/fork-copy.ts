import { ii1WelcomeHref } from "@/lib/ii1/welcome-href";

/** User-facing Fork label. One word, never "Fork vault". */
export const II1_FORK_LABEL = "Fork";

export function ii1ForkSignInHref(next = "/explore"): string {
  return ii1WelcomeHref({ tab: "signin", next });
}

export function canShowIi1Fork(opts: { isDemo: boolean; isOwn: boolean }): boolean {
  return !opts.isDemo && !opts.isOwn;
}
