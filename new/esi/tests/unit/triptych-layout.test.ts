import { describe, expect, it } from "vitest";
import {
  filledTriptychPanes,
  pickTriptychClass,
  pickTriptychLayout,
  triptychAxisForAspect,
  triptychCellsAtStep,
  triptychPanesForLook,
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

  it("tiles only filled faces, so 1 or 2 of 3 still fit the chosen frame", () => {
    const sparse: Ii1ProcessStamp[] = [
      {
        id: "s0",
        face: { id: "a", url: "/a.png", mediaKind: "image" },
        options: [
          { id: "a", url: "/a.png", mediaKind: "image" },
          { id: "b", url: "", mediaKind: "image" },
          { id: "c", url: "/c.png", mediaKind: "image" },
        ],
      },
    ];
    const cells = triptychCellsAtStep(sparse, 0, 3);
    expect(cells).toEqual([
      expect.objectContaining({ url: "/a.png" }),
      null,
      expect.objectContaining({ url: "/c.png" }),
    ]);
    const filled = filledTriptychPanes(cells);
    expect(filled.map((p) => p.typeIndex)).toEqual([0, 2]);
    expect(pickTriptychClass(filled.length, "portrait")).toBe("two-stack");
    expect(pickTriptychClass(1, "landscape")).toBe("one");
  });

  it("stacks tall frames and splits wide frames, including 1:1 and long strips", () => {
    expect(triptychAxisForAspect("portrait")).toBe("stack");
    expect(triptychAxisForAspect("story")).toBe("stack");
    expect(triptychAxisForAspect("1:1")).toBe("stack");
    expect(triptychAxisForAspect("landscape")).toBe("split");
    expect(triptychAxisForAspect("2.39:1")).toBe("split");
    expect(pickTriptychClass(1, "portrait")).toBe("one");
    expect(pickTriptychClass(2, "portrait")).toBe("two-stack");
    expect(pickTriptychClass(3, "portrait")).toBe("three-stack");
    expect(pickTriptychClass(2, "landscape")).toBe("two-split");
    expect(pickTriptychClass(3, "landscape")).toBe("three-split");
    expect(pickTriptychClass(3, "story")).toBe("three-stack");
    expect(pickTriptychClass(2, "1:1")).toBe("two-stack");
    expect(pickTriptychClass(2, "2.39:1")).toBe("two-split");
  });

  it("keeps empty lanes when previewing 3-up", () => {
    const panes = triptychPanesForLook(
      [
        { id: "a", url: "/a.png", mediaKind: "image" },
        null,
        { id: "c", url: "/c.png", mediaKind: "image" },
      ],
      true,
    );
    expect(panes).toHaveLength(3);
    expect(panes[1]?.cell).toBeNull();
    expect(pickTriptychClass(3, "portrait")).toBe("three-stack");
  });
});
