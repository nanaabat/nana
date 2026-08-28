import Link from "next/link";
import { after } from "next/server";
import { Ii1ActivityView, type Ii1ActivityItem } from "@/components/feed/Ii1ActivityView";
import { Ii1CollabInvitesPanel } from "@/components/feed/Ii1CollabInvitesPanel";
import { getCurrentUser } from "@/lib/auth/session";
import { ii1WelcomeHref } from "@/lib/ii1/welcome-href";
import { listLikedIds, listSavedIds } from "@/lib/db/ii1-engagement";
import {
  listSocialNotificationsForUser,
  markSocialNotificationsRead,
} from "@/lib/db/ii1-notifications";
import { ensureProfileForUser, getProfileByUserId, listMomentsForUser } from "@/lib/db/profiles";
import {
  activityHrefForNotification,
  momentPermalinkForIds,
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
  collab_invite: "invited you to collab",
  collab_accept: "joined your lane collab",
  process_continue: "continued your process",
  zip_proposed: "proposed a Zip rejoin",
  tag: "tagged you in a process",
  line: "sealed work on a vault you share",
};

export default async function ExploreActivityPage() {
  const user = await getCurrentUser();
  if (!user) {
    return (
      <div className="ii1-profile ii1-profile--setup">
        <h1 className="ii1-profile__setup-title">Activity</h1>
        <p className="ii1-profile__setup-lede">
          Sign in to see likes, comments, forks, message alerts, and publishes without leaving Explore.
        </p>
        <Link
          href={ii1WelcomeHref({ tab: "signin", next: "/explore/activity" })}
          className="ii1-profile__btn ii1-profile__btn--primary"
        >
          Sign in
        </Link>
      </div>
    );
  }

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
  const engagementIds = [...new Set([...saved.slice(0, 12), ...liked.slice(0, 12)])];
  const momentPermalinks = await momentPermalinkForIds(engagementIds);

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
      href: momentPermalinks.get(id) ?? "/explore",
    });
  }

  for (const id of liked.slice(0, 12)) {
    items.push({
      id: `like-${id}`,
      who: handle,
      text: "loved a process",
      when: new Date().toISOString(),
      href: momentPermalinks.get(id) ?? "/explore",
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
    <>
      <Ii1CollabInvitesPanel />
      <Ii1ActivityView items={items} inbound />
    </>
  );
}
