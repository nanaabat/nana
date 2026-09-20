import Link from "next/link";
import { after } from "next/server";
import { Ii1ActivityFeed } from "@/components/feed/Ii1ActivityFeed";
import { Ii1CollabInvitesPanel } from "@/components/feed/Ii1CollabInvitesPanel";
import { getCurrentUser } from "@/lib/auth/session";
import { ii1WelcomeHref } from "@/lib/ii1/welcome-href";
import {
  listSocialNotificationsForUser,
  markSocialNotificationsRead,
} from "@/lib/db/ii1-notifications";
import { ensureProfileForUser, getProfileByUserId } from "@/lib/db/profiles";
import {
  activityHrefForNotification,
  resolveMomentIdsForNotifications,
} from "@/lib/social/activity-href";
import { applyActivityTargetFaces, loadActivityTargetFaces } from "@/lib/social/activity-target-faces";
import { aggregateSocialNotifications } from "@/lib/social/ii1-activity-feed";

export const dynamic = "force-dynamic";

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

  const notifications = await listSocialNotificationsForUser(user.id, 60).catch(() => []);
  const momentByCommentId = await resolveMomentIdsForNotifications(notifications);
  const faces = await loadActivityTargetFaces(notifications).catch(() => new Map());
  const faced = applyActivityTargetFaces(notifications, faces);

  const initialItems = aggregateSocialNotifications(faced, (n) =>
    activityHrefForNotification({
      kind: n.kind,
      targetId: n.targetId,
      targetKind: n.targetKind,
      recipientHandle: handle,
      actorHandle: n.actorHandle,
      momentId: momentByCommentId.get(n.targetId) ?? null,
    }),
  );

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
      <Ii1ActivityFeed initialItems={initialItems} recipientHandle={handle} />
    </>
  );
}
