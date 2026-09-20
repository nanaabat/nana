import { describe, expect, it } from "vitest";
import {
  aggregateSocialNotifications,
  groupActivityFeedItems,
  relativeActivityWhen,
} from "@/lib/social/ii1-activity-feed";
import type { SocialNotificationRow } from "@/lib/db/ii1-notifications";

function notif(
  partial: Partial<SocialNotificationRow> & Pick<SocialNotificationRow, "id" | "actorHandle">,
): SocialNotificationRow {
  return {
    recipientId: "r1",
    actorId: partial.actorId ?? partial.id,
    kind: partial.kind ?? "like",
    targetId: partial.targetId ?? "m1",
    targetKind: partial.targetKind ?? "moment",
    readAt: null,
    createdAt: partial.createdAt ?? "2026-09-01T12:00:00.000Z",
    actorDisplayName: partial.actorDisplayName ?? partial.actorHandle,
    actorAvatarUrl: partial.actorAvatarUrl,
    ...partial,
  };
}

describe("ii1-activity-feed", () => {
  it("aggregates same-day likes on one target", () => {
    const rows = [
      notif({ id: "1", actorHandle: "alice", createdAt: "2026-09-01T10:00:00.000Z" }),
      notif({ id: "2", actorHandle: "bob", createdAt: "2026-09-01T11:00:00.000Z" }),
      notif({ id: "3", actorHandle: "cara", createdAt: "2026-09-01T12:00:00.000Z" }),
    ];
    const items = aggregateSocialNotifications(rows, () => "/u/me#ii1-post-m1");
    expect(items).toHaveLength(1);
    expect(items[0].actors).toHaveLength(2);
    expect(items[0].othersCount).toBe(1);
    expect(items[0].text).toMatch(/alice/i);
    expect(items[0].text).toMatch(/1 other/i);
  });

  it("keeps the post thumb and title on the aggregated row", () => {
    const rows = [
      notif({
        id: "1",
        actorHandle: "lily",
        targetId: "post-9",
        targetTitle: "Evening still",
        targetThumbUrl: "https://cdn.example/still.jpg",
      }),
    ];
    const items = aggregateSocialNotifications(rows, () => "/u/me#ii1-post-post-9");
    expect(items[0].targetTitle).toBe("Evening still");
    expect(items[0].thumbUrl).toBe("https://cdn.example/still.jpg");
  });

  it("groups into last 7 / last 30 / earlier", () => {
    const now = Date.parse("2026-09-06T12:00:00.000Z");
    const items = [
      {
        id: "a",
        kind: "like",
        actors: [{ handle: "a", displayName: "a" }],
        othersCount: 0,
        text: "a loved",
        when: "2026-09-05T12:00:00.000Z",
        href: "/",
      },
      {
        id: "b",
        kind: "like",
        actors: [{ handle: "b", displayName: "b" }],
        othersCount: 0,
        text: "b loved",
        when: "2026-08-20T12:00:00.000Z",
        href: "/",
      },
      {
        id: "c",
        kind: "like",
        actors: [{ handle: "c", displayName: "c" }],
        othersCount: 0,
        text: "c loved",
        when: "2026-06-01T12:00:00.000Z",
        href: "/",
      },
    ];
    const groups = groupActivityFeedItems(items, now);
    expect(groups.map((g) => g.id)).toEqual(["last7", "last30", "earlier"]);
  });

  it("formats relative times", () => {
    const now = Date.parse("2026-09-06T12:00:00.000Z");
    expect(relativeActivityWhen("2026-09-06T11:30:00.000Z", now)).toBe("30m");
    expect(relativeActivityWhen("2026-09-05T12:00:00.000Z", now)).toBe("1d");
  });
});
