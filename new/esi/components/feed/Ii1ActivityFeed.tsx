"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { sanitizeAvatarUrl } from "@/lib/profile/avatar-url";
import {
  aggregateSocialNotifications,
  groupActivityFeedItems,
  activityDateLabel,
  relativeActivityWhen,
  type ActivityFeedItem,
} from "@/lib/social/ii1-activity-feed";
import { activityCopyForNotification } from "@/lib/social/activity-copy";
import { activityHrefForNotification } from "@/lib/social/activity-href-path";
import type { SocialNotificationRow } from "@/lib/db/ii1-notifications";

type FilterId = "all" | "following" | "comments" | "loves";

type FaceHint = { id: string; projectId?: string; caption: string; main: { url: string } };

type Props = {
  /** Compact embed under phone-home pulse (no page chrome). */
  embed?: boolean;
  /** Optional preloaded rows (SSR activity page). */
  initialItems?: ActivityFeedItem[];
  recipientHandle?: string | null;
  /** Owner posts used to fill missing thumbs / titles on Mine Activity. */
  faces?: FaceHint[];
};

const FILTERS: { id: FilterId; label: string }[] = [
  { id: "all", label: "All" },
  { id: "following", label: "People you follow" },
  { id: "comments", label: "Comments" },
  { id: "loves", label: "Loves" },
];

function initials(name: string): string {
  return name
    .split(/\s+/)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function ActorAvatar({
  actor,
  stacked,
}: {
  actor: ActivityFeedItem["actors"][0];
  stacked?: boolean;
}) {
  const src = sanitizeAvatarUrl(actor.avatarUrl);
  return (
    <span className={`ii1-act-feed__avatar${stacked ? " is-stacked" : ""}`} aria-hidden>
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" loading="lazy" decoding="async" />
      ) : (
        <span className="ii1-act-feed__initials">{initials(actor.displayName || actor.handle)}</span>
      )}
    </span>
  );
}

function mapApiNotifications(raw: unknown[], recipientHandle: string): ActivityFeedItem[] {
  const rows: SocialNotificationRow[] = raw.map((row) => {
    const r = row as Record<string, unknown>;
    return {
      id: String(r.id),
      recipientId: String(r.recipientId ?? ""),
      actorId: String(r.actorId ?? ""),
      kind: r.kind as SocialNotificationRow["kind"],
      targetId: String(r.targetId ?? ""),
      targetKind: (r.targetKind as SocialNotificationRow["targetKind"]) || "moment",
      readAt: r.readAt != null ? String(r.readAt) : null,
      createdAt: String(r.createdAt ?? new Date().toISOString()),
      actorHandle: r.actorHandle != null ? String(r.actorHandle) : undefined,
      actorDisplayName: r.actorDisplayName != null ? String(r.actorDisplayName) : undefined,
      actorAvatarUrl: r.actorAvatarUrl != null ? String(r.actorAvatarUrl) : undefined,
      targetThumbUrl: r.targetThumbUrl != null ? String(r.targetThumbUrl) : undefined,
      targetTitle: r.targetTitle != null ? String(r.targetTitle) : undefined,
    };
  });

  return aggregateSocialNotifications(rows, (n) =>
    activityHrefForNotification({
      kind: n.kind,
      targetId: n.targetId,
      targetKind: n.targetKind,
      recipientHandle,
      actorHandle: n.actorHandle,
    }),
  );
}

function filterItems(items: ActivityFeedItem[], filter: FilterId): ActivityFeedItem[] {
  if (filter === "all") return items;
  if (filter === "comments") {
    return items.filter(
      (i) => i.kind === "comment" || i.kind === "comment_reply" || i.kind === "comment_like",
    );
  }
  if (filter === "loves") {
    return items.filter((i) => i.kind === "like" || i.kind === "comment_like");
  }
  return items.filter((i) => i.kind !== "line" && i.kind !== "collab_invite");
}

function targetLabel(item: ActivityFeedItem): string {
  if (item.targetTitle?.trim()) return item.targetTitle.trim();
  if (item.kind === "message" || item.kind === "line") return "Line";
  if (item.kind === "fork") return "Vault";
  if (item.targetKind === "project") return "Vault";
  return "Post";
}

/** Engagement list: who, which post, and when. Circular avatars. Orange time pills. */
function applyFaces(items: ActivityFeedItem[], faces?: FaceHint[]): ActivityFeedItem[] {
  if (!faces?.length) return items;
  return items.map((item) => {
    if (item.thumbUrl && item.targetTitle) return item;
    const face = faces.find((f) => f.id === item.targetId || f.projectId === item.targetId);
    if (!face) return item;
    return {
      ...item,
      thumbUrl: item.thumbUrl || face.main.url || null,
      targetTitle: item.targetTitle || face.caption.slice(0, 72) || null,
    };
  });
}

export function Ii1ActivityFeed({ embed = false, initialItems, recipientHandle, faces }: Props) {
  const [items, setItems] = useState<ActivityFeedItem[]>(initialItems ?? []);
  const [loading, setLoading] = useState(!initialItems);
  const [filter, setFilter] = useState<FilterId>("all");
  const [handle, setHandle] = useState(recipientHandle ?? "");

  useEffect(() => {
    if (initialItems) {
      setItems(initialItems);
      setLoading(false);
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        const [meRes, notifRes] = await Promise.all([
          fetch("/api/profile", { credentials: "include", cache: "no-store" }),
          fetch("/api/ii1/notifications?limit=60", { credentials: "include", cache: "no-store" }),
        ]);
        if (cancelled) return;
        let nextHandle = handle;
        if (meRes.ok) {
          const me = (await meRes.json().catch(() => ({}))) as {
            public?: { handle?: string };
          };
          nextHandle = me.public?.handle?.trim() || nextHandle;
          setHandle(nextHandle);
        }
        if (!notifRes.ok) {
          setItems([]);
          return;
        }
        const data = (await notifRes.json().catch(() => ({}))) as {
          notifications?: unknown[];
        };
        const raw = Array.isArray(data.notifications) ? data.notifications : [];
        setItems(mapApiNotifications(raw, nextHandle || "you"));
      } catch {
        if (!cancelled) setItems([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- boot once unless SSR items change
  }, [initialItems]);

  const filtered = useMemo(() => filterItems(applyFaces(items, faces), filter), [items, filter, faces]);
  const groups = useMemo(() => groupActivityFeedItems(filtered), [filtered]);

  return (
    <section className={`ii1-act-feed${embed ? " ii1-act-feed--embed" : ""}`} aria-label="Activity">
      {!embed ? (
        <header className="ii1-act-feed__head">
          <h1 className="ii1-act-feed__title">Activity</h1>
          <p className="ii1-act-feed__lede">
            Loves, comments, forks, and Line alerts on your process.
          </p>
        </header>
      ) : (
        <h2 className="ii1-act-feed__embed-title">Activity</h2>
      )}

      <div className="ii1-act-feed__pills" role="tablist" aria-label="Activity filters">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            role="tab"
            aria-selected={filter === f.id}
            className={`ii1-act-feed__pill${filter === f.id ? " is-on" : ""}`}
            onClick={() => setFilter(f.id)}
          >
            {f.label}
          </button>
        ))}
      </div>

      {loading ? (
        <p className="ii1-act-feed__empty" aria-busy>
          Loading activity…
        </p>
      ) : groups.length === 0 ? (
        <p className="ii1-act-feed__empty">
          No activity yet. When someone loves, comments on, or forks your process, it shows up here.
        </p>
      ) : (
        groups.map((group) => (
          <div key={group.id} className="ii1-act-feed__group">
            <h3 className="ii1-act-feed__group-title">{group.title}</h3>
            <ul className="ii1-act-feed__list">
              {group.items.map((item) => (
                <li key={item.id} className="ii1-act-feed__row">
                  <Link href={item.href} className="ii1-act-feed__avatars" aria-hidden>
                    {item.actors.map((a, i) => (
                      <ActorAvatar key={`${a.handle}-${i}`} actor={a} stacked={i > 0} />
                    ))}
                  </Link>
                  <div className="ii1-act-feed__body">
                    <p className="ii1-act-feed__text">
                      <Link href={item.href} className="ii1-act-feed__link">
                        {item.text || activityCopyForNotification(item.kind, item.targetKind)}
                      </Link>
                    </p>
                    <p className="ii1-act-feed__target">
                      <Link href={item.href}>{targetLabel(item)}</Link>
                    </p>
                  </div>
                  <time dateTime={item.when} className="ii1-act-feed__stamp">
                    <span className="ii1-act-feed__date">{activityDateLabel(item.when)}</span>
                    <span className="ii1-act-feed__when">{relativeActivityWhen(item.when)}</span>
                  </time>
                  {item.thumbUrl ? (
                    <Link href={item.href} className="ii1-act-feed__thumb" aria-label={`Open ${targetLabel(item)}`}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={item.thumbUrl} alt="" loading="lazy" decoding="async" />
                    </Link>
                  ) : (
                    <Link href={item.href} className="ii1-act-feed__thumb ii1-act-feed__thumb--empty">
                      <span>{targetLabel(item).slice(0, 1)}</span>
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))
      )}
    </section>
  );
}
