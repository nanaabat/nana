import { describe, expect, it } from "vitest";
import type { Ii1Pin } from "@/lib/morpho/ii1-pins";
import { rankIi1PinsForSearch } from "@/lib/social/ii1-work-search";

function pin(partial: Partial<Ii1Pin> & Pick<Ii1Pin, "id" | "handle" | "src">): Ii1Pin {
  return {
    title: "Process",
    aspect: "portrait",
    ...partial,
  };
}

describe("rankIi1PinsForSearch", () => {
  const pins: Ii1Pin[] = [
    pin({
      id: "1",
      handle: "lily",
      displayName: "Lily Chen",
      title: "Facade study",
      caption: "brick massing",
      src: "/a.jpg",
      createdAt: "2026-08-01T00:00:00.000Z",
    }),
    pin({
      id: "2",
      handle: "marcus",
      displayName: "Marcus",
      title: "Kitchen sketch",
      caption: "cabinet layout",
      src: "/b.jpg",
      projectId: "vault-1",
      createdAt: "2026-08-18T00:00:00.000Z",
    }),
    pin({
      id: "3",
      handle: "aria",
      displayName: "Aria",
      title: "Process",
      caption: "",
      src: "/c.jpg",
      createdAt: "2026-08-19T00:00:00.000Z",
    }),
  ];

  it("returns all pins when query is empty", () => {
    expect(rankIi1PinsForSearch(pins, "  ").map((p) => p.id)).toEqual(["1", "2", "3"]);
  });

  it("ranks handle matches above weak caption hits", () => {
    const ranked = rankIi1PinsForSearch(pins, "lily");
    expect(ranked[0]?.id).toBe("1");
    expect(ranked.map((p) => p.id)).not.toContain("3");
  });

  it("matches multi-token queries across fields", () => {
    const ranked = rankIi1PinsForSearch(pins, "kitchen vault");
    expect(ranked[0]?.id).toBe("2");
  });

  it("matches @handles and title words", () => {
    const byHandle = rankIi1PinsForSearch(pins, "@marcus");
    expect(byHandle[0]?.id).toBe("2");
    const facade = rankIi1PinsForSearch(pins, "facade");
    expect(facade[0]?.id).toBe("1");
  });
});
