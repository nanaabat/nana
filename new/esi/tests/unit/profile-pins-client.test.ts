import { describe, expect, it } from "vitest";
import {
  applyPinToggle,
  softDefaultPinIds,
  vaultIsPinEligible,
} from "@/lib/morpho/profile-pins-client";
import { PIN_GRID_MAX } from "@/lib/morpho/ii1-profile-data";
import type { ProjectWithMeta } from "@/types/project";

function vault(
  partial: Partial<ProjectWithMeta> & Pick<ProjectWithMeta, "id" | "visibility">,
): ProjectWithMeta {
  return {
    owner_id: "u1",
    title: partial.id,
    description: null,
    created_at: "2026-07-01T00:00:00.000Z",
    updated_at: partial.updated_at ?? "2026-07-01T00:00:00.000Z",
    slug: partial.id,
    owner_slug: "owner",
    license: null,
    readme: null,
    template_key: null,
    last_state_at: null,
    state_count: 0,
    storage_bytes: 0,
    fork_parent_id: partial.fork_parent_id ?? null,
    star_count: 0,
    public_page_visits: 0,
    fork_count: 0,
    membership_role: partial.membership_role ?? "owner",
    ...partial,
  };
}

describe("vaultIsPinEligible", () => {
  it("allows public owned vaults and forks", () => {
    expect(vaultIsPinEligible(vault({ id: "a", visibility: "public" }))).toBe(true);
    expect(
      vaultIsPinEligible(vault({ id: "b", visibility: "private", fork_parent_id: "parent" })),
    ).toBe(true);
  });

  it("blocks private non-fork and shared vaults", () => {
    expect(vaultIsPinEligible(vault({ id: "c", visibility: "private" }))).toBe(false);
    expect(
      vaultIsPinEligible(vault({ id: "d", visibility: "public", membership_role: "editor" })),
    ).toBe(false);
  });
});

describe("applyPinToggle", () => {
  it("seeds soft-default then removes on first unpin", () => {
    const result = applyPinToggle(null, "a", false, ["a", "b", "c"]);
    expect(result).toEqual({ ok: true, pinIds: ["b", "c"] });
  });

  it("adds a pin to an explicit list", () => {
    const result = applyPinToggle(["a"], "b", true, ["a", "b"]);
    expect(result).toEqual({ ok: true, pinIds: ["a", "b"] });
  });

  it("rejects when at cap", () => {
    const full = Array.from({ length: PIN_GRID_MAX }, (_, i) => `p${i}`);
    const result = applyPinToggle(full, "extra", true, full);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/up to 6/i);
  });

  it("allows clearing the last pin", () => {
    const result = applyPinToggle(["a"], "a", false, ["a", "b"]);
    expect(result).toEqual({ ok: true, pinIds: [] });
  });
});

describe("softDefaultPinIds", () => {
  it("keeps eligible vaults newest first and caps at PIN_GRID_MAX", () => {
    const projects = [
      vault({ id: "old", visibility: "public", updated_at: "2026-01-01T00:00:00.000Z" }),
      vault({ id: "new", visibility: "public", updated_at: "2026-07-01T00:00:00.000Z" }),
      vault({ id: "priv", visibility: "private", updated_at: "2026-08-01T00:00:00.000Z" }),
      ...Array.from({ length: 8 }, (_, i) =>
        vault({
          id: `x${i}`,
          visibility: "public",
          updated_at: `2026-06-${String(10 + i).padStart(2, "0")}T00:00:00.000Z`,
        }),
      ),
    ];
    const ids = softDefaultPinIds(projects);
    expect(ids[0]).toBe("new");
    expect(ids).not.toContain("priv");
    expect(ids).toHaveLength(PIN_GRID_MAX);
  });
});
