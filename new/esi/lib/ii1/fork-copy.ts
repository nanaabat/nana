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

/**
 * Legacy media forks stuffed caption with `Fork of @handle`.
 * New forks keep attribution on fork_parent_moment_id + UI label only.
 */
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

/**
 * Caption shown under a post. Attribution-only legacy strings are hidden so they
 * do not duplicate the "Fork of @handle" label.
 */
export function ii1VisiblePostCaption(caption: string | null | undefined): string {
  const c = (caption ?? "").trim();
  if (!c || isIi1MediaForkPost(c)) return "";
  return c;
}

/**
 * Draft caption when forking: prefer a real note, else the parent's caption
 * (unless that parent caption is itself an attribution-only string).
 */
export function ii1ForkCaptionFromParent(parentCaption: string | null | undefined): string {
  return ii1VisiblePostCaption(parentCaption);
}

/** Composer seed: keep a real user note; replace legacy attribution with parent copy. */
export function ii1ForkDraftCaption(opts: {
  momentCaption?: string | null;
  parentCaption?: string | null;
}): string {
  const own = (opts.momentCaption ?? "").trim();
  if (own && !isIi1MediaForkPost(own)) return own;
  return ii1ForkCaptionFromParent(opts.parentCaption);
}

export function ii1ForkDraftHref(momentId: string): string {
  return `/explore/create?draft=${encodeURIComponent(momentId)}`;
}
