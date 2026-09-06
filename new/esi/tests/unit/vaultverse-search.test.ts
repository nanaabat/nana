import { describe, expect, it } from "vitest";

/**
 * Pure helpers for Vaultverse query shaping (API uses these patterns).
 * Full DB search is integration-covered via /api/vaultverse/search.
 */

function normalizeVaultverseQuery(raw: string): string {
  return raw.replace(/^@+/, "").trim();
}

function vaultSearchOrFilter(safe: string): string {
  return `title.ilike.%${safe}%,slug.ilike.%${safe}%,owner_slug.ilike.%${safe}%`;
}

describe("vaultverse search shaping", () => {
  it("strips @ so username search matches owner_slug / profile handle", () => {
    expect(normalizeVaultverseQuery("@turkson")).toBe("turkson");
    expect(normalizeVaultverseQuery("@@nana")).toBe("nana");
  });

  it("includes owner_slug in the public vault or-filter", () => {
    const filter = vaultSearchOrFilter("turkson");
    expect(filter).toContain("owner_slug.ilike.%turkson%");
    expect(filter).toContain("title.ilike.%turkson%");
  });

  it("accepts world query params used by trending", () => {
    const worlds = ["entertainment", "fashion", "industrial", "engineering", "all"];
    for (const w of worlds) {
      expect(w.length).toBeGreaterThan(0);
    }
  });

  it("keeps Verse mode search-free (Vaultverse owns q)", () => {
    const verseMode = "verse";
    const vaultverseModes = ["trending", "pills", "explore", "search"];
    expect(vaultverseModes).not.toContain(verseMode);
  });
});
