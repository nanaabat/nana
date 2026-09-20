/**
 * Instagram-style activity feed helpers for II.I.
 * Groups inbound notifications into chronological buckets and aggregates
 * same-kind / same-target likes ("X, Y and N others loved…").
 */

import { activityCopyForNotification } from "@/lib/social/activity-copy";
import type {
  SocialNotificationKind,
  SocialNotificationRow,
  SocialNotificationTargetKind,
} from "@/lib/db/ii1-notifications";

export type ActivityFeedActor = {
  handle: string;
  displayName: string;
  avatarUrl?: string;
};

export type ActivityFeedItem = {
  id: string;
  kind: string;
  actors: ActivityFeedActor[];
  /** Extra people beyond the first two actors (for "and N others"). */
  othersCount: number;
  text: string;
  when: string;
  href: string;
  thumbUrl?: string | null;
  targetTitle?: string | null;
  targetKind?: string;
  targetId?: string;
};

export type ActivityFeedGroup = {
  id: "last7" | "last30" | "earlier";
  title: string;
  items: ActivityFeedItem[];
};

const MS_DAY = 86_400_000;

function actorFromNotif(n: SocialNotificationRow): ActivityFeedActor {
  const handle = (n.actorHandle || "someone").replace(/^@/, "");
  return {
    handle,
    displayName: n.actorDisplayName || handle,
    avatarUrl: n.actorAvatarUrl,
  };
}

function aggregateKey(n: SocialNotificationRow): string {
  if (n.kind === "like" || n.kind === "save" || n.kind === "repost" || n.kind === "comment_like") {
    const day = n.createdAt.slice(0, 10);
    return `${n.kind}:${n.targetKind}:${n.targetId}:${day}`;
  }
  return `solo:${n.id}`;
}

export function relativeActivityWhen(iso: string, now = Date.now()): string {
  const diff = now - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "now";
  if (mins < 60) return `${mins}m`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  if (days < 14) return `${days}d`;
  if (days < 60) return `${Math.floor(days / 7)}w`;
  return `${Math.floor(days / 30)}mo`;
}

/** Calendar date for Activity rows. Orange chip only. Relative bits stay muted. */
export function activityDateLabel(iso: string, locale = "en-US"): string {
  const dt = new Date(iso);
  if (!Number.isFinite(dt.getTime())) return "";
  return dt.toLocaleDateString(locale, { month: "short", day: "numeric" });
}

function formatAggregatedText(
  kind: SocialNotificationKind | string,
  targetKind: SocialNotificationTargetKind | string | undefined,
  actors: ActivityFeedActor[],
  othersCount: number,
): string {
  const verb = activityCopyForNotification(kind, targetKind);
  const names = actors.map((a) => a.displayName || a.handle);
  if (names.length === 0) return verb;
  if (othersCount <= 0) {
    if (names.length === 1) return `${names[0]} ${verb}`;
    return `${names[0]}, ${names[1]} ${verb}`;
  }
  const lead = names.length >= 2 ? `${names[0]}, ${names[1]}` : names[0];
  return `${lead} and ${othersCount} other${othersCount === 1 ? "" : "s"} ${verb}`;
}

export function aggregateSocialNotifications(
  rows: SocialNotificationRow[],
  hrefFor: (n: SocialNotificationRow) => string,
  thumbFor?: (n: SocialNotificationRow) => string | null | undefined,
): ActivityFeedItem[] {
  const buckets = new Map<
    string,
    {
      kind: string;
      targetKind?: string;
      targetId?: string;
      actors: ActivityFeedActor[];
      seen: Set<string>;
      when: string;
      href: string;
      thumbUrl?: string | null;
      targetTitle?: string | null;
      ids: string[];
    }
  >();

  for (const n of rows) {
    const key = aggregateKey(n);
    const actor = actorFromNotif(n);
    const existing = buckets.get(key);
    if (!existing) {
      buckets.set(key, {
        kind: n.kind,
        targetKind: n.targetKind,
        targetId: n.targetId,
        actors: [actor],
        seen: new Set([actor.handle.toLowerCase()]),
        when: n.createdAt,
        href: hrefFor(n),
        thumbUrl: thumbFor?.(n) ?? n.targetThumbUrl ?? null,
        targetTitle: n.targetTitle ?? null,
        ids: [n.id],
      });
      continue;
    }
    if (!existing.seen.has(actor.handle.toLowerCase())) {
      existing.seen.add(actor.handle.toLowerCase());
      if (existing.actors.length < 2) existing.actors.push(actor);
      else existing.ids.push(n.id);
    }
    if (n.createdAt > existing.when) existing.when = n.createdAt;
    if (!existing.thumbUrl) existing.thumbUrl = thumbFor?.(n) ?? n.targetThumbUrl ?? null;
    if (!existing.targetTitle && n.targetTitle) existing.targetTitle = n.targetTitle;
  }

  const items: ActivityFeedItem[] = [];
  for (const [key, b] of buckets) {
    const totalPeople = b.seen.size;
    const othersCount = Math.max(0, totalPeople - b.actors.length);
    items.push({
      id: `agg-${key}`,
      kind: b.kind,
      actors: b.actors,
      othersCount,
      text: formatAggregatedText(b.kind, b.targetKind, b.actors, othersCount),
      when: b.when,
      href: b.href,
      thumbUrl: b.thumbUrl,
      targetTitle: b.targetTitle,
      targetKind: b.targetKind,
      targetId: b.targetId,
    });
  }

  return items.sort((a, b) => b.when.localeCompare(a.when));
}

export function groupActivityFeedItems(
  items: ActivityFeedItem[],
  now = Date.now(),
): ActivityFeedGroup[] {
  const last7: ActivityFeedItem[] = [];
  const last30: ActivityFeedItem[] = [];
  const earlier: ActivityFeedItem[] = [];

  for (const item of items) {
    const age = now - new Date(item.when).getTime();
    if (age <= 7 * MS_DAY) last7.push(item);
    else if (age <= 30 * MS_DAY) last30.push(item);
    else earlier.push(item);
  }

  const groups: ActivityFeedGroup[] = [];
  if (last7.length) groups.push({ id: "last7", title: "Last 7 days", items: last7 });
  if (last30.length) groups.push({ id: "last30", title: "Last 30 days", items: last30 });
  if (earlier.length) groups.push({ id: "earlier", title: "Earlier", items: earlier });
  return groups;
}
