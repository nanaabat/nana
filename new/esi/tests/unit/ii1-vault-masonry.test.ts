import { describe, expect, it } from "vitest";
import {
  flattenVaultMasonryIds,
  packVaultMasonry,
  vaultMasonryAspectForId,
  vaultMasonryHash01,
} from "@/lib/morpho/ii1-vault-masonry";

describe("ii1-vault-masonry", () => {
  it("hash is stable and in unit range", () => {
    const a = vaultMasonryHash01("vault-a");
    const b = vaultMasonryHash01("vault-a");
    expect(a).toBe(b);
    expect(a).toBeGreaterThanOrEqual(0);
    expect(a).toBeLessThan(1);
    expect(vaultMasonryHash01("vault-a")).not.toBe(vaultMasonryHash01("vault-b"));
  });

  it("assigns varied aspects across many ids", () => {
    const aspects = new Set(
      Array.from({ length: 40 }, (_, i) => vaultMasonryAspectForId(`v-${i}`)),
    );
    expect(aspects.size).toBeGreaterThanOrEqual(3);
  });

  it("packs into twos with shortest-column placement", () => {
    const items = Array.from({ length: 6 }, (_, i) => ({
      id: `p-${i}`,
      aspect: i % 2 === 0 ? ("tall" as const) : ("square" as const),
    }));
    const blocks = packVaultMasonry(items);
    expect(blocks.some((b) => b.kind === "twos")).toBe(true);
    const twos = blocks.find((b) => b.kind === "twos");
    if (!twos || twos.kind !== "twos") throw new Error("expected twos");
    const [left, right] = twos.columns;
    expect(left.length + right.length).toBeGreaterThan(0);
    // All items appear exactly once across the layout.
    expect(flattenVaultMasonryIds(blocks).sort()).toEqual(items.map((x) => x.id).sort());
  });

  it("sometimes inserts a full-width line block for longer lists", () => {
    const items = Array.from({ length: 24 }, (_, i) => ({ id: `line-${i}` }));
    const blocks = packVaultMasonry(items);
    expect(blocks.some((b) => b.kind === "line")).toBe(true);
    const line = blocks.find((b) => b.kind === "line");
    if (!line || line.kind !== "line") throw new Error("expected line");
    expect(line.cells.length).toBeGreaterThanOrEqual(1);
    expect(line.cells.length).toBeLessThanOrEqual(4);
    expect(flattenVaultMasonryIds(blocks).length).toBe(24);
  });

  it("empty input yields no blocks", () => {
    expect(packVaultMasonry([])).toEqual([]);
  });
});
