import { redirect } from "next/navigation";
import { after } from "next/server";
import { Ii1ActivityView, type Ii1ActivityItem } from "@/components/feed/Ii1ActivityView";
import { PortfolioIi1Frame } from "@/components/portfolio/PortfolioIi1Frame";
import { getCurrentUser } from "@/lib/auth/session";
import { listLikedIds, listSavedIds } from "@/lib/db/ii1-engagement";
import {
  listSocialNotificationsForUser,
  markSocialNotificationsRead,
} from "@/lib/db/ii1-notifications";
import { ensureProfileForUser, getProfileByUserId, listMomentsForUser } from "@/lib/db/profiles";
import {
  activityHrefForNotification,
  resolveMomentIdsForNotifications,
} from "@/lib/social/activity-href";

export const dynamic = "force-dynamic";

const KIND_TEXT: Record<string, string> = {
  like: "loved your process",
  save: "saved your process",
  repost: "reposted your process",
  fork: "forked your vault",
  message: "sent you a message",
  comment: "commented on your process",
  comment_reply: "replied to your comment",
  comment_like: "loved your comment",
  line: "sealed work on a vault you share",
};

/** Portfolio Activity = same data as /explore/activity. */
export default async function PortfolioActivityPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/portfolio/activity");

  await ensureProfileForUser(user);
  const row = await getProfileByUserId(user.id);
  const handle = row?.handle ?? "you";

  const [moments, saved, liked, notifications] = await Promise.all([
    listMomentsForUser(user.id),
    listSavedIds(user.id).catch(() => [] as string[]),
    listLikedIds(user.id).catch(() => [] as string[]),
    listSocialNotificationsForUser(user.id, 40).catch(() => []),
  ]);

  const items: Ii1ActivityItem[] = [];
  const momentByCommentId = await resolveMomentIdsForNotifications(notifications);

  for (const n of notifications) {
    const who = n.actorHandle ?? "someone";
    const verb = KIND_TEXT[n.kind] ?? "engaged with your work";
    const href = activityHrefForNotification({
      kind: n.kind,
      targetId: n.targetId,
      targetKind: n.targetKind,
      recipientHandle: handle,
      actorHandle: n.actorHandle,
      momentId: momentByCommentId.get(n.targetId) ?? null,
    });
    items.push({
      id: `notif-${n.id}`,
      who,
      text: verb,
      when: n.createdAt,
      href,
    });
  }

  for (const m of moments.slice(0, 24)) {
    items.push({
      id: `pub-${m.id}`,
      who: handle,
      text: `published "${(m.caption || m.projectTitle || "process").slice(0, 64)}"`,
      when: m.createdAt,
      href: `/u/${handle}#ii1-post-${m.id}`,
    });
  }

  for (const id of saved.slice(0, 12)) {
    items.push({
      id: `save-${id}`,
      who: handle,
      text: "saved a process",
      when: new Date().toISOString(),
      href: "/dashboard",
    });
  }

  for (const id of liked.slice(0, 12)) {
    items.push({
      id: `like-${id}`,
      who: handle,
      text: "loved a process",
      when: new Date().toISOString(),
      href: "/dashboard",
    });
  }

  items.sort((a, b) => b.when.localeCompare(a.when));

  const unreadIds = notifications.filter((n) => !n.readAt).map((n) => n.id);
  if (unreadIds.length > 0) {
    after(async () => {
      try {
        await markSocialNotificationsRead(user.id, unreadIds);
      } catch (err) {
        console.error("[activity] mark read failed", err);
      }
    });
  }

  return (
    <PortfolioIi1Frame>
      <Ii1ActivityView items={items} inbound />
    </PortfolioIi1Frame>
  );
}
