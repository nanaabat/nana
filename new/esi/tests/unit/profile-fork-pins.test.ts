import { describe, expect, it } from "vitest";
import { sumInboundVaultForks } from "@/lib/profile/inbound-forks";
import { buildPublicPortfolioFeed, type PublicProjectSummary } from "@/lib/portfolio/build-public-feed";
import {
  decodePinnedProjectIds,
  encodePinnedProjectIds,
  PINS_CLEARED_SENTINEL,
  projectsToPins,
} from "@/lib/morpho/ii1-profile-data";

const publicVault: PublicProjectSummary = {
  id: "p1",
  title: "Studio",
  slug: "studio",
  state_count: 3,
  last_state_at: "2026-07-01T00:00:00.000Z",
  visibility: "public",
};

const privateFork: PublicProjectSummary = {
  id: "f1",
  title: "Pavilion fork",
  slug: "pavilion-fork",
  state_count: 2,
  last_state_at: "2026-07-02T00:00:00.000Z",
  visibility: "private",
  forkParentId: "parent-1",
  forkHostTool: "rhino",
  openExactReady: true,
};

const secondVault: PublicProjectSummary = {
  id: "p2",
  title: "Plimpton",
  slug: "plimpton",
  state_count: 1,
  last_state_at: "2026-07-03T00:00:00.000Z",
  visibility: "public",
};

describe("profile forks on pins", () => {
  it("includes private forks in owner pin cards with fork metadata", () => {
    const pins = projectsToPins([publicVault, privateFork], null);
    expect(pins).toHaveLength(2);
    const fork = pins.find((p) => p.id === "f1");
    expect(fork?.isFork).toBe(true);
    expect(fork?.visibility).toBe("private");
    expect(fork?.kind).toBe("Fork");
    expect(fork?.description.toLowerCase()).toContain("rhino");
    expect(fork?.openExactReady).toBe(true);
  });

  it("synthesizes public vaults into the posts feed only when they have visual media", () => {
    const bare = buildPublicPortfolioFeed([], [publicVault, privateFork]);
    expect(bare).toEqual([]);

    const withMedia: PublicProjectSummary = {
      ...publicVault,
      displayMediaUrl: "s3m:u/cover.jpg",
      displayMediaKind: "photo",
      displayMediaSource: "cover",
    };
    const feed = buildPublicPortfolioFeed([], [withMedia, privateFork]);
    expect(feed).toHaveLength(1);
    expect(feed[0]?.id).toBe("public-project-p1");
    expect(feed[0]?.kind).toBe("project");
    expect(feed[0]?.mediaUrl).toBe("s3m:u/cover.jpg");
  });
});

describe("projectsToPins customize / unpin", () => {
  it("soft-defaults to all projects when pins were never customized", () => {
    const pins = projectsToPins([publicVault, secondVault], null);
    expect(pins.map((p) => p.id)).toEqual(["p1", "p2"]);
  });

  it("shows only selected pin ids in order (does not append unpinned)", () => {
    const pins = projectsToPins([publicVault, secondVault, privateFork], ["p2", "p1"]);
    expect(pins.map((p) => p.id)).toEqual(["p2", "p1"]);
  });

  it("shows an empty grid when pins were explicitly cleared", () => {
    const pins = projectsToPins([publicVault, secondVault], []);
    expect(pins).toHaveLength(0);
  });
});

describe("pin id encode / decode", () => {
  it("treats empty DB default as never customized", () => {
    expect(decodePinnedProjectIds([])).toBeNull();
    expect(decodePinnedProjectIds(null)).toBeNull();
  });

  it("round-trips an explicit clear so reload stays empty", () => {
    const stored = encodePinnedProjectIds([]);
    expect(stored).toEqual([PINS_CLEARED_SENTINEL]);
    expect(decodePinnedProjectIds(stored)).toEqual([]);
  });

  it("round-trips a real pin list", () => {
    const stored = encodePinnedProjectIds(["p2", "p1"]);
    expect(stored).toEqual(["p2", "p1"]);
    expect(decodePinnedProjectIds(stored)).toEqual(["p2", "p1"]);
  });
});

describe("sumInboundVaultForks", () => {
  it("sums forkCount on owned vaults (inbound children), not forks you created", () => {
    expect(
      sumInboundVaultForks([
        { forkCount: 3 },
        { forkCount: 2 },
        { forkParentId: "someone-else", forkCount: 0 },
      ]),
    ).toBe(5);
    expect(sumInboundVaultForks([{ forkCount: 0 }, {}])).toBe(0);
  });
});
