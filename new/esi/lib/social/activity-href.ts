import { getCommentById } from "@/lib/db/ii1-comments";
import { getMomentTarget } from "@/lib/db/ii1-reposts";
import { getProfileByUserId } from "@/lib/db/profiles";
import type {
  SocialNotificationKind,
  SocialNotificationTargetKind,
} from "@/lib/db/ii1-notifications";
import { parseGroupChainThreadId } from "@/lib/projects/line-inbox";
import { betaChainInboxHref, groupChainInboxHref, loungeChainInboxHref } from "@/lib/projects/line";

export function activityHrefForNotification(input: {
  kind: SocialNotificationKind | string;
  targetId: string;
  targetKind: SocialNotificationTargetKind | string;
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

/** Resolve comment-target notifications to their parent moment id. */
export async function resolveMomentIdsForNotifications(
  rows: Array<{ targetId: string; targetKind: string }>,
): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  const commentIds = [
    ...new Set(
      rows
        .filter((r) => r.targetKind === "comment")
        .map((r) => r.targetId.trim())
        .filter(Boolean),
    ),
  ];
  await Promise.all(
    commentIds.map(async (id) => {
      try {
        const c = await getCommentById(id);
        if (c?.momentId) map.set(id, c.momentId);
      } catch {
        // ignore missing comments
      }
    }),
  );
  return map;
}

/** Resolve `/u/{handle}#ii1-post-{id}` permalinks for saved/liked activity rows. */
export async function momentPermalinkForIds(
  momentIds: string[],
): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  const unique = [...new Set(momentIds.map((id) => id.trim()).filter(Boolean))];
  await Promise.all(
    unique.map(async (momentId) => {
      try {
        const moment = await getMomentTarget(momentId);
        if (!moment?.userId) return;
        const profile = await getProfileByUserId(moment.userId);
        const handle = profile?.handle?.trim();
        if (!handle) return;
        map.set(momentId, `/u/${encodeURIComponent(handle)}#ii1-post-${encodeURIComponent(momentId)}`);
      } catch {
        // skip missing rows
      }
    }),
  );
  return map;
}
