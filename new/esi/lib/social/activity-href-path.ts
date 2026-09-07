/**
 * Client-safe activity permalink helpers.
 * Keep server DB imports out of this module (Ii1ActivityFeed is a client component).
 */
import { parseGroupChainThreadId } from "@/lib/projects/line-inbox";
import { betaChainInboxHref, groupChainInboxHref, loungeChainInboxHref } from "@/lib/projects/line";

export function activityHrefForNotification(input: {
  kind: string;
  targetId: string;
  targetKind: string;
  recipientHandle: string;
  actorHandle?: string;
  /** Resolved moment id when target was a comment row. */
  momentId?: string | null;
}): string {
  if (input.kind === "line" || input.targetKind === "line") {
    return `/explore/line?line=${encodeURIComponent(input.targetId)}`;
  }
  if (input.kind === "message" && input.targetKind === "project") {
    return `/projects/${encodeURIComponent(input.targetId)}?tab=people&line=vault`;
  }
  if (input.targetKind === "lounge") {
    return loungeChainInboxHref();
  }
  if (input.targetKind === "beta") {
    return betaChainInboxHref();
  }
  if (input.targetKind === "group_chain" || (input.targetKind === "chain_request" && parseGroupChainThreadId(input.targetId))) {
    const groupId = parseGroupChainThreadId(input.targetId) || input.targetId;
    return groupChainInboxHref(groupId);
  }
  if (input.kind === "message" && input.targetKind === "chain_request") {
    const who = input.actorHandle ?? "someone";
    return `/explore/line?surface=inbox&peer=${encodeURIComponent(who)}`;
  }
  if (input.kind === "message") {
    const who = input.actorHandle ?? "someone";
    return `/explore/line?surface=inbox&peer=${encodeURIComponent(who)}`;
  }
  if (input.targetKind === "project" || input.kind === "fork") {
    return `/projects/${encodeURIComponent(input.targetId)}`;
  }

  const momentId = (input.momentId || input.targetId).trim();
  const openComments =
    input.kind === "comment" ||
    input.kind === "comment_reply" ||
    input.kind === "comment_like";
  const hash = openComments
    ? `ii1-post-${momentId}:comments`
    : `ii1-post-${momentId}`;
  return `/u/${encodeURIComponent(input.recipientHandle)}#${hash}`;
}
