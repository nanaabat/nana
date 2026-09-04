import { describe, expect, it } from "vitest";
import { parseIi1LineSurface } from "@/lib/ii1/shipped-lines";
import {
  II1_LINE_WORLDS_SCRUBBER,
  bucketLinesForTimeMachine,
  countNewerLines,
  filterYoursProfileLines,
  isNearLadderTop,
  lineMatchesWorldTopic,
  lineWorldHeat,
  listWorldsPills,
  parseLineWorldMode,
  parseYoursProfileTab,
  shouldSoftMergeLadderTip,
  sortLinesByWorldHeat,
  worldsBucketAnchorId,
  worldsPillMaxHeat,
  worldsPillSnippet,
  worldsPillWeight,
} from "@/lib/ii1/line-worlds";
import { sortLinesWithYoursPin, yoursPinStorageKey } from "@/lib/ii1/yours-pin";
import type { Ii1ShippedLine } from "@/lib/db/ii1-lines";

function fakeLine(partial: Partial<Ii1ShippedLine> & { id: string; createdAt: string }): Ii1ShippedLine {
  return {
    userId: "u1",
    body: "hello",
    expiryMode: "until_archived",
    expiresAt: null,
    archivedAt: null,
    visibility: "public",
    replyToLineId: null,
    rootLineId: null,
    forkFromLineId: null,
    quoteToLineId: null,
    updatedAt: partial.createdAt,
    active: true,
    loves: 0,
    omg: 0,
    reposts: 0,
    views: 0,
    replyCount: 0,
    ...partial,
  };
}

describe("Line surface parse", () => {
  it("parses worlds and yours", () => {
    expect(parseIi1LineSurface("worlds")).toBe("worlds");
    expect(parseIi1LineSurface("trending")).toBe("worlds");
    expect(parseIi1LineSurface("yours")).toBe("yours");
    expect(parseIi1LineSurface("lines")).toBe("lines");
  });
});

describe("Worlds Pills", () => {
  it("ranks hotter Lines above colder ones", () => {
    const cold = fakeLine({
      id: "a",
      createdAt: new Date().toISOString(),
      loves: 0,
      omg: 0,
      reposts: 0,
    });
    const hot = fakeLine({
      id: "b",
      createdAt: new Date().toISOString(),
      loves: 12,
      omg: 4,
      reposts: 2,
    });
    expect(lineWorldHeat(hot)).toBeGreaterThan(lineWorldHeat(cold));
    expect(sortLinesByWorldHeat([cold, hot])[0]?.id).toBe("b");
  });

  it("buckets Now / Today / Week / Earlier", () => {
    const now = new Date("2026-09-02T18:00:00.000Z");
    const lines = [
      fakeLine({ id: "1", createdAt: "2026-09-02T17:30:00.000Z" }),
      fakeLine({ id: "2", createdAt: "2026-09-02T10:00:00.000Z" }),
      fakeLine({ id: "3", createdAt: "2026-08-30T10:00:00.000Z" }),
      fakeLine({ id: "4", createdAt: "2026-07-01T10:00:00.000Z" }),
    ];
    const buckets = bucketLinesForTimeMachine(lines, now);
    expect(buckets.map((b) => b.id)).toEqual(["now", "today", "week", "earlier"]);
    expect(buckets.find((b) => b.id === "now")?.lines[0]?.id).toBe("1");
  });

  it("counts newer Lines after a known tip", () => {
    const tipAt = "2026-09-02T12:00:00.000Z";
    const incoming = [
      fakeLine({ id: "new", createdAt: "2026-09-02T13:00:00.000Z" }),
      fakeLine({ id: "old", createdAt: "2026-09-02T11:00:00.000Z" }),
    ];
    expect(countNewerLines(incoming, "old", tipAt).map((l) => l.id)).toEqual(["new"]);
  });

  it("soft-merges tip when near the top", () => {
    expect(isNearLadderTop(0)).toBe(true);
    expect(isNearLadderTop(200)).toBe(false);
    expect(shouldSoftMergeLadderTip({ nearTop: true, pendingCount: 2 })).toBe(true);
    expect(shouldSoftMergeLadderTip({ nearTop: false, pendingCount: 2 })).toBe(false);
  });

  it("exposes scrubber anchors for every era", () => {
    expect(II1_LINE_WORLDS_SCRUBBER.map((t) => t.id)).toEqual([
      "now",
      "today",
      "week",
      "earlier",
    ]);
    expect(worldsBucketAnchorId("week")).toBe("ii1-worlds-bucket-week");
  });

  it("lists flat Worlds Pills by heat without Time Machine eras", () => {
    const cold = fakeLine({
      id: "a",
      createdAt: new Date().toISOString(),
      loves: 0,
      omg: 0,
      reposts: 0,
    });
    const hot = fakeLine({
      id: "b",
      createdAt: new Date().toISOString(),
      loves: 12,
      omg: 4,
      reposts: 2,
    });
    expect(listWorldsPills([cold, hot], 10).map((l) => l.id)).toEqual(["b", "a"]);
  });

  it("weights louder pills higher and shortens quiet snippets", () => {
    const cold = fakeLine({
      id: "a",
      createdAt: new Date().toISOString(),
      loves: 0,
      omg: 0,
      reposts: 0,
    });
    const hot = fakeLine({
      id: "b",
      createdAt: new Date().toISOString(),
      loves: 12,
      omg: 4,
      reposts: 2,
      body: "x".repeat(80),
    });
    const max = worldsPillMaxHeat([cold, hot]);
    expect(worldsPillWeight(hot, max)).toBe(4);
    expect(worldsPillWeight(cold, max)).toBe(1);
    expect(worldsPillSnippet(hot.body, 4).length).toBeLessThanOrEqual(73);
    expect(worldsPillSnippet(hot.body, 1).length).toBeLessThanOrEqual(29);
  });

  it("parses Worlds modes and topic keywords", () => {
    expect(parseLineWorldMode("trending")).toBe("trending");
    expect(parseLineWorldMode("sports")).toBe("sports");
    expect(parseLineWorldMode("nope")).toBe("explore");
    expect(
      lineMatchesWorldTopic(
        fakeLine({ id: "s", createdAt: "2026-09-02T12:00:00.000Z", body: "NBA finals tonight" }),
        "sports",
      ),
    ).toBe(true);
    expect(
      lineMatchesWorldTopic(
        fakeLine({ id: "e", createdAt: "2026-09-02T12:00:00.000Z", body: "new album drop" }),
        "entertainment",
      ),
    ).toBe(true);
  });
});

describe("Yours profile tabs", () => {
  it("filters posts, replies, and quote reposts", () => {
    expect(parseYoursProfileTab("replies")).toBe("replies");
    const rows = [
      fakeLine({ id: "root", createdAt: "2026-09-02T12:00:00.000Z" }),
      fakeLine({
        id: "reply",
        createdAt: "2026-09-02T11:00:00.000Z",
        replyToLineId: "root",
        rootLineId: "root",
      }),
      fakeLine({
        id: "quote",
        createdAt: "2026-09-02T10:00:00.000Z",
        quoteToLineId: "root",
      }),
    ];
    expect(filterYoursProfileLines(rows, "posts").map((l) => l.id)).toEqual(["root", "quote"]);
    expect(filterYoursProfileLines(rows, "replies").map((l) => l.id)).toEqual(["reply"]);
    expect(filterYoursProfileLines(rows, "reposts").map((l) => l.id)).toEqual(["quote"]);
  });
});

describe("Yours pin", () => {
  it("sorts the pinned Line to the top of the ladder", () => {
    const rows = [
      fakeLine({ id: "a", createdAt: "2026-09-02T12:00:00.000Z" }),
      fakeLine({ id: "b", createdAt: "2026-09-02T11:00:00.000Z" }),
      fakeLine({ id: "c", createdAt: "2026-09-02T10:00:00.000Z" }),
    ];
    expect(sortLinesWithYoursPin(rows, "b").map((l) => l.id)).toEqual(["b", "a", "c"]);
    expect(sortLinesWithYoursPin(rows, null).map((l) => l.id)).toEqual(["a", "b", "c"]);
  });

  it("builds a stable storage key", () => {
    expect(yoursPinStorageKey("@Maya")).toBe("esi-ii1-yours-pin:maya");
  });
});
