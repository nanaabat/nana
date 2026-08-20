import { describe, expect, it } from "vitest";
import {
  filledTriptychPanes,
  pickTriptychLayout,
  triptychCellsAtStep,
} from "@/lib/morpho/triptych-layout";
import type { Ii1ProcessStamp } from "@/lib/morpho/post-formats";

function stamp(id: string, url: string): Ii1ProcessStamp {
  const face = { id: `${id}-f`, url, mediaKind: "image" as const };
  return {
    id,
    face,
    options: [face, { id: `${id}-t2`, url, mediaKind: "image" }, { id: `${id}-t3`, url, mediaKind: "image" }],
  };
}

describe("triptych layout", () => {
  it("returns a cell per type at the step", () => {
    const cells = triptychCellsAtStep([stamp("a", "/a.png")], 0);
    expect(cells).toHaveLength(3);
  });

  it("drops empty panes for the main stage", () => {
    const filled = filledTriptychPanes([
      { id: "a", url: "/a.png", mediaKind: "image" },
      null,
      { id: "c", url: "/c.png", mediaKind: "image" },
    ]);
    expect(filled.map((p) => p.typeIndex)).toEqual([0, 2]);
    expect(pickTriptychLayout(filled.length)).toBe("two");
  });

  it("keeps one, two, and three inside the same frame family", () => {
    expect(pickTriptychLayout(1)).toBe("one");
    expect(pickTriptychLayout(2)).toBe("two");
    expect(pickTriptychLayout(3)).toBe("three");
    expect(pickTriptychLayout(0)).toBe("one");
  });
});
