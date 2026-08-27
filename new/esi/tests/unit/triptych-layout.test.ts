import { describe, expect, it } from "vitest";
import {
  collageOptionsForCount,
  collagePlan,
  filledTriptychPanes,
  isCollageOptionActive,
  normalizeIi1Collage,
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
    expect(pickTriptychClass(filled.length, "portrait")).toBe("two-split");
    expect(pickTriptychClass(1, "landscape")).toBe("one");
  });

  it("hides empty lanes on the stage", () => {
    const panes = triptychPanesForLook(
      [
        { id: "a", url: "/a.png", mediaKind: "image" },
        null,
        { id: "c", url: "/c.png", mediaKind: "image" },
      ],
      false,
    );
    expect(panes).toHaveLength(2);
    expect(panes.map((p) => p.typeIndex)).toEqual([0, 2]);
  });

  it("Look 3 never borrows media from other S steps (holes stay empty at this step)", () => {
    const stamps: Ii1ProcessStamp[] = [
      {
        id: "s0",
        face: { id: "s0t1", url: "/step0-only.png", mediaKind: "image" },
        options: [{ id: "s0t1", url: "/step0-only.png", mediaKind: "image" }],
      },
      {
        id: "s1",
        face: { id: "s1t2", url: "/step1-lane2.png", mediaKind: "image" },
        options: [
          { id: "s1t1", url: "", mediaKind: "image" },
          { id: "s1t2", url: "/step1-lane2.png", mediaKind: "image" },
          { id: "s1t3", url: "", mediaKind: "image" },
        ],
      },
    ];
    const atStep1 = triptychCellsAtStep(stamps, 1, 3);
    expect(atStep1[0]).toBeNull();
    expect(atStep1[1]?.url).toBe("/step1-lane2.png");
    expect(atStep1[2]).toBeNull();
    expect(filledTriptychPanes(atStep1)).toHaveLength(1);
    expect(atStep1.some((c) => c?.url === "/step0-only.png")).toBe(false);
  });

  it("keepEmpty preview keeps holes; stage mode still drops empties", () => {
    const cells: Array<{ id: string; url: string; mediaKind: "image" } | null> = [
      { id: "a", url: "/a.png", mediaKind: "image" },
      null,
      { id: "c", url: "/c.png", mediaKind: "image" },
    ];
    expect(triptychPanesForLook(cells, true)).toHaveLength(3);
    expect(triptychPanesForLook(cells, true)[1]?.cell).toBeNull();
    expect(triptychPanesForLook(cells, false)).toHaveLength(2);
  });
});

describe("seller collages", () => {
  it("normalizes unknown collage ids to ribbon", () => {
    expect(normalizeIi1Collage("")).toBe("ribbon");
    expect(normalizeIi1Collage("STRIP")).toBe("strip");
    expect(normalizeIi1Collage("tower")).toBe("tower");
    expect(normalizeIi1Collage("hero-right")).toBe("hero-right");
    expect(normalizeIi1Collage("cap")).toBe("cap");
    expect(normalizeIi1Collage("base")).toBe("base");
  });

  it("keeps a single face in the chosen ratio", () => {
    expect(collagePlan("portrait", 1).frameCss).toBe("4 / 5");
    expect(collagePlan("landscape", 1).frameCss).toBe("16 / 9");
    expect(collagePlan("story", 1).className).toBe("one");
  });

  it("keeps the post card on the chosen ratio; faces fill that frame", () => {
    const two = collagePlan("portrait", 2);
    expect(two.axis).toBe("split");
    expect(two.frameCss).toBe("4 / 5");
    expect(two.tileCss).toBe("4 / 5");
    expect(two.ratioLabel).toBe("4:5");
    expect(two.layoutHint).toBe("2 across");
    const three = collagePlan("portrait", 3);
    expect(three.className).toBe("three-hero");
    expect(three.frameCss).toBe("4 / 5");
    expect(three.tileCss).toBe("4 / 5");
    expect(three.layoutHint).toBe("board");
    expect(pickTriptychClass(3, "story")).toBe("three-hero");
    expect(collagePlan("story", 3).frameCss).toBe("9 / 16");
    expect(collagePlan("story", 3).tileCss).toBe("9 / 16");
    expect(collagePlan("1:1", 2).frameCss).toBe("1 / 1");
    expect(collagePlan("1:1", 2).tileCss).toBe("1 / 1");
    expect(collagePlan("1:1", 3).className).toBe("three-hero");
  });

  it("keeps three landscape faces inside the 16:9 card", () => {
    const three = collagePlan("landscape", 3);
    expect(three.className).toBe("three-hero");
    expect(three.frameCss).toBe("16 / 9");
    expect(three.tileCss).toBe("16 / 9");
    expect(pickTriptychClass(3, "landscape")).toBe("three-hero");
    expect(collagePlan("2.39:1", 3).className).toBe("three-hero");
    const two = collagePlan("landscape", 2);
    expect(two.axis).toBe("split");
    expect(two.frameCss).toBe("16 / 9");
    expect(two.tileCss).toBe("16 / 9");
  });

  it("lets strip and tower override ribbon without growing the card", () => {
    expect(collagePlan("portrait", 3, "tower").axis).toBe("stack");
    expect(collagePlan("portrait", 3, "tower").frameCss).toBe("4 / 5");
    expect(collagePlan("portrait", 3, "tower").tileCss).toBe("4 / 5");
    expect(collagePlan("portrait", 3, "tower").className).toBe("three-stack");
    expect(collagePlan("landscape", 3, "strip").axis).toBe("split");
    expect(collagePlan("landscape", 3, "strip").frameCss).toBe("16 / 9");
    expect(collagePlan("landscape", 3, "strip").className).toBe("three-split");
    expect(collagePlan("portrait", 2, "tower").className).toBe("two-stack");
    expect(collagePlan("landscape", 2, "strip").className).toBe("two-split");
  });

  it("offers named 3-up frames in portrait and landscape", () => {
    expect(collagePlan("portrait", 3, "hero-right").className).toBe("three-hero-end");
    expect(collagePlan("landscape", 3, "hero-right").className).toBe("three-hero-end");
    expect(collagePlan("portrait", 3, "cap").className).toBe("three-cap");
    expect(collagePlan("landscape", 3, "base").className).toBe("three-base");
    expect(collagePlan("portrait", 3, "cap").frameCss).toBe("4 / 5");
    expect(collagePlan("landscape", 3, "base").frameCss).toBe("16 / 9");
  });

  it("uses a row axis for ribbon 3-up helper", () => {
    expect(triptychAxisForAspect("portrait")).toBe("split");
    expect(triptychAxisForAspect("landscape")).toBe("split");
  });

  it("shows horizontal and vertical at 2, then named frames at 3", () => {
    expect(collageOptionsForCount(2).map((o) => o.id)).toEqual(["strip", "tower"]);
    expect(collageOptionsForCount(3).map((o) => o.id)).toEqual([
      "strip",
      "tower",
      "ribbon",
      "hero-right",
      "cap",
      "base",
    ]);
    expect(isCollageOptionActive("ribbon", "strip", 2)).toBe(true);
    expect(isCollageOptionActive("ribbon", "ribbon", 3)).toBe(true);
    expect(isCollageOptionActive("tower", "strip", 2)).toBe(false);
  });

  it("keeps 3-across inside the chosen card so the frame never grows or letterboxes", () => {
    const portrait = collagePlan("portrait", 3, "strip");
    expect(portrait.letterbox).toBe(false);
    expect(portrait.frameCss).toBe("4 / 5");
    expect(portrait.clusterCss).toBe("4 / 5");
    const story = collagePlan("story", 3, "strip");
    expect(story.frameCss).toBe("9 / 16");
    expect(story.clusterCss).toBe("9 / 16");
    const landscape = collagePlan("landscape", 3, "tower");
    expect(landscape.frameCss).toBe("16 / 9");
    expect(landscape.clusterCss).toBe("16 / 9");
  });
});
