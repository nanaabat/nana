import { describe, expect, it } from "vitest";
import {
  filterVaultsByWorld,
  normalizeVaultWorld,
  rankVaultsByEngagement,
  vaultEngagementScore,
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

  it("normalizes and filters vault worlds", () => {
    expect(normalizeVaultWorld("Fashion")).toBe("fashion");
    expect(normalizeVaultWorld("space")).toBeNull();
    const rows = [
      { id: "1", vault_world: "fashion" },
      { id: "2", vault_world: "engineering" },
      { id: "3", vault_world: null },
    ];
    expect(filterVaultsByWorld(rows, "all")).toHaveLength(3);
    // Exact match + untagged fill so worlds are not empty when public vaults exist.
    expect(filterVaultsByWorld(rows, "fashion").map((r) => r.id)).toEqual(["1", "3"]);
    expect(filterVaultsByWorld(rows, "engineering").map((r) => r.id)).toEqual(["2", "3"]);
  });
});
