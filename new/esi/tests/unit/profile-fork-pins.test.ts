import { describe, expect, it } from "vitest";
import { buildPublicPortfolioFeed, type PublicProjectSummary } from "@/lib/portfolio/build-public-feed";
import { projectsToPins } from "@/lib/morpho/ii1-profile-data";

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

  it("does not put private forks into the public feed synthesis", () => {
    const feed = buildPublicPortfolioFeed([], [publicVault, privateFork]);
    expect(feed.map((m) => m.projectId)).toEqual(["p1"]);
  });
});
