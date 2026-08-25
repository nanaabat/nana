import { ii1WelcomeHref } from "@/lib/ii1/welcome-href";

/** User-facing Fork label. One word, never "Fork vault". */
export const II1_FORK_LABEL = "Fork";

export function ii1ForkSignInHref(next = "/explore"): string {
  return ii1WelcomeHref({ tab: "signin", next });
}

export function canShowIi1Fork(opts: { isDemo: boolean; isOwn: boolean }): boolean {
  return !opts.isDemo && !opts.isOwn;
}

type ForkMomentLike = {
  caption?: string | null;
  forkParentMomentId?: string | null;
  visibility?: string | null;
};

/** Media forks use caption `Fork of @handle` (see ii1-media-fork) or fork_parent_moment_id. */
export function isIi1MediaForkPost(caption: string | null | undefined): boolean {
  const c = (caption ?? "").trim();
  if (!c) return false;
  if (/^fork of @/i.test(c)) return true;
  return c.toLowerCase() === "fork";
}

export function isIi1MediaForkMoment(moment: ForkMomentLike): boolean {
  if (moment.forkParentMomentId) return true;
  return isIi1MediaForkPost(moment.caption);
}

/** Private fork rows stay off the feed until the owner posts. */
export function isIi1ForkDraftMoment(moment: ForkMomentLike): boolean {
  return Boolean(moment.forkParentMomentId) && moment.visibility === "private";
}

export function parseIi1ForkParentHandle(caption: string | null | undefined): string | undefined {
  const m = /^(?:fork of )?@([a-z0-9_]+)/i.exec((caption ?? "").trim());
  return m?.[1]?.toLowerCase();
}

export function ii1ForkDraftHref(momentId: string): string {
  return `/explore/create?draft=${encodeURIComponent(momentId)}`;
}
