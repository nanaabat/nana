import { describe, expect, it } from "vitest";
import {
  filterVaultsByWorld,
  normalizeVaultWorld,
  rankVaultsByEngagement,
  rankVaultsByTrending,
  rankVaultsForExplore,
  rankVaultsForSearch,
  vaultEngagementScore,
  vaultTrendingScore,
  VAULT_WORLD_IDS,
} from "@/lib/projects/vault-engagement";

describe("vault engagement ranking", () => {
  it("scores traces and loves above visits", () => {
    const quiet = vaultEngagementScore({
      public_page_visits: 100,
      star_count: 0,
      trace_count: 0,
    });
    const loved = vaultEngagementScore({
      public_page_visits: 2,
      star_count: 8,
      trace_count: 3,
    });
    expect(loved).toBeGreaterThan(quiet);
  });

  it("ranks vaults by engagement then recency", () => {
    const ranked = rankVaultsByEngagement([
      {
        id: "a",
        star_count: 1,
        trace_count: 0,
        last_state_at: "2026-09-01T00:00:00.000Z",
      },
      {
        id: "b",
        star_count: 0,
        trace_count: 4,
        last_state_at: "2026-08-01T00:00:00.000Z",
      },
      {
        id: "c",
        star_count: 1,
        trace_count: 0,
        last_state_at: "2026-09-05T00:00:00.000Z",
      },
    ]);
    expect(ranked.map((r) => r.id)).toEqual(["b", "c", "a"]);
  });

  it("boosts fresh vaults in trending velocity", () => {
    const now = Date.parse("2026-09-07T12:00:00.000Z");
    const fresh = vaultTrendingScore(
      {
        star_count: 2,
        trace_count: 1,
        last_state_at: "2026-09-07T10:00:00.000Z",
      },
      now,
    );
    const stale = vaultTrendingScore(
      {
        star_count: 8,
        trace_count: 2,
        last_state_at: "2026-06-01T00:00:00.000Z",
      },
      now,
    );
    expect(fresh).toBeGreaterThan(stale);
    const ranked = rankVaultsByTrending(
      [
        { id: "stale", star_count: 8, trace_count: 2, last_state_at: "2026-06-01T00:00:00.000Z" },
        { id: "fresh", star_count: 2, trace_count: 1, last_state_at: "2026-09-07T10:00:00.000Z" },
      ],
      now,
    );
    expect(ranked[0]?.id).toBe("fresh");
  });

  it("exposes Vous worlds without All or Industrial", () => {
    expect([...VAULT_WORLD_IDS]).toEqual([
      "entertainment",
      "fashion",
      "engineering",
      "robotics",
      "sports_car",
      "gaming",
    ]);
    expect(normalizeVaultWorld("Fashion")).toBe("fashion");
    expect(normalizeVaultWorld("Sports Car")).toBe("sports_car");
    expect(normalizeVaultWorld("industrial")).toBe("engineering");
    expect(normalizeVaultWorld("space")).toBeNull();
    const rows = [
      { id: "1", vault_world: "fashion" },
      { id: "2", vault_world: "engineering" },
      { id: "3", vault_world: null },
      { id: "4", vault_world: "gaming" },
    ];
    expect(filterVaultsByWorld(rows, "all")).toHaveLength(4);
    expect(filterVaultsByWorld(rows, "fashion").map((r) => r.id)).toEqual(["1", "3"]);
    expect(filterVaultsByWorld(rows, "gaming").map((r) => r.id)).toEqual(["4", "3"]);
  });

  it("ranks search by handle/title relevance then velocity", () => {
    const ranked = rankVaultsForSearch(
      [
        {
          id: "a",
          title: "Quiet loft",
          owner_handle: "nana",
          star_count: 20,
          last_state_at: "2026-09-01T00:00:00.000Z",
        },
        {
          id: "b",
          title: "Turbo chassis",
          owner_handle: "turkson",
          star_count: 1,
          last_state_at: "2026-09-06T00:00:00.000Z",
        },
      ],
      "turkson",
    );
    expect(ranked[0]?.id).toBe("b");
  });

  it("explore mix differs from pure engagement order for mid tier", () => {
    const rows = Array.from({ length: 8 }, (_, i) => ({
      id: String.fromCharCode(97 + i),
      star_count: 10 - i,
      trace_count: 0,
      last_state_at: "2026-09-01T00:00:00.000Z",
    }));
    const engagement = rankVaultsByEngagement(rows).map((r) => r.id);
    const explore = rankVaultsForExplore(rows).map((r) => r.id);
    expect(explore.slice(0, 2)).toEqual(engagement.slice(0, 2));
    expect(explore).not.toEqual(engagement);
  });
});
