import { describe, expect, it } from "vitest";
import { exploreFeedScore } from "@/lib/social/explore-feed-rank";
import type { ExploreFeedItem } from "@/lib/portfolio/explore-feed";
import {
  feedAgeDays,
  feedTtlMultiplier,
  II1_FEED_HARD_TTL_DAYS,
  II1_FEED_PEAK_DAYS,
  passesForYouHardExpiry,
} from "@/lib/social/feed-for-you";

function item(createdAt: string, handle = "a"): ExploreFeedItem {
  return {
    id: "1",
    kind: "media",
    visibility: "public",
    caption: "",
    createdAt,
    author: { handle, displayName: handle },
  };
}

describe("feed for you TTL + taste", () => {
  const peakMs = Date.parse("2026-08-01T12:00:00.000Z");

  it("keeps full weight during peak days", () => {
    const fresh = new Date(peakMs + II1_FEED_PEAK_DAYS * 0.5 * 86_400_000).toISOString();
    expect(feedTtlMultiplier(fresh, peakMs + II1_FEED_PEAK_DAYS * 0.5 * 86_400_000)).toBe(1);
  });

  it("decays after peak and drops at hard TTL", () => {
    const now = Date.parse("2026-08-19T12:00:00.000Z");
    const mid = new Date(now - (II1_FEED_PEAK_DAYS + 5) * 86_400_000).toISOString();
    const old = new Date(now - (II1_FEED_HARD_TTL_DAYS + 1) * 86_400_000).toISOString();
    expect(feedTtlMultiplier(mid, now)).toBeLessThan(1);
    expect(feedTtlMultiplier(old, now)).toBe(0);
    expect(passesForYouHardExpiry(old, now)).toBe(false);
  });

  it("boosts authors the viewer engages with", () => {
    const now = Date.parse("2026-08-19T12:00:00.000Z");
    const created = "2026-08-18T12:00:00.000Z";
    const base = exploreFeedScore(item(created, "neutral"), "none", now, 0, null);
    const boosted = exploreFeedScore(item(created, "fav"), "none", now, 0, {
      affinityByHandle: new Map([["fav", 0.8]]),
    });
    expect(boosted).toBeGreaterThan(base);
  });

  it("downranks less-like-this authors", () => {
    const now = Date.parse("2026-08-19T12:00:00.000Z");
    const created = "2026-08-18T12:00:00.000Z";
    const base = exploreFeedScore(
      { ...item(created, "x"), author: { handle: "x", displayName: "x", userId: "uid-x" } },
      "none",
      now,
      0,
      null,
    );
    const penalized = exploreFeedScore(
      { ...item(created, "x"), author: { handle: "x", displayName: "x", userId: "uid-x" } },
      "none",
      now,
      0,
      { lessAuthorIds: new Set(["uid-x"]) },
    );
    expect(penalized).toBeLessThan(base);
  });

  it("reports feed age in days", () => {
    const iso = "2026-08-01T12:00:00.000Z";
    const now = Date.parse("2026-08-08T12:00:00.000Z");
    expect(feedAgeDays(iso, now)).toBe(7);
  });
});
