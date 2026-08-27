import { describe, expect, it } from "vitest";
import {
  composeCreateProcessStamps,
  createProcessCellKey,
} from "@/lib/morpho/compose-create-stamps";
import {
  cellAt,
  processFilmstripUrls,
} from "@/lib/morpho/post-formats";
import {
  filledTriptychPanes,
  triptychCellsAtStep,
  triptychPanesForLook,
} from "@/lib/morpho/triptych-layout";

describe("composeCreateProcessStamps (Create Look 3)", () => {
  it("keeps empty (type, step) holes empty and never borrows first filled lane as face", () => {
    const cells = {
      [createProcessCellKey(1, 0)]: { previewUrl: "/t2-s0.png", mediaKind: "image" as const },
      [createProcessCellKey(1, 1)]: { previewUrl: "/t2-s1.png", mediaKind: "image" as const },
      [createProcessCellKey(0, 2)]: { previewUrl: "/t1-s2.png", mediaKind: "image" as const },
    };
    const stamps = composeCreateProcessStamps(cells, 3, 3);

    expect(cellAt(stamps, 0, 0)).toBeNull();
    expect(cellAt(stamps, 0, 1)?.url).toBe("/t2-s0.png");
    expect(cellAt(stamps, 0, 2)).toBeNull();
    expect(stamps[0]?.face.url).toBe("");
    expect(stamps[0]?.face.url).not.toBe("/t2-s0.png");

    const strip = processFilmstripUrls(stamps, 3);
    expect(strip).toEqual([
      [null, null, "/t1-s2.png"],
      ["/t2-s0.png", "/t2-s1.png", null],
      [null, null, null],
    ]);
    expect(strip.flat().filter((u) => u === "/t2-s0.png")).toHaveLength(1);
  });

  it("Look 3 stage preview keeps empty panes (keepEmpty) without filling from other lanes", () => {
    const cells = {
      [createProcessCellKey(0, 0)]: { previewUrl: "/a.png", mediaKind: "image" as const },
      [createProcessCellKey(2, 0)]: { previewUrl: "/c.png", mediaKind: "image" as const },
    };
    const stamps = composeCreateProcessStamps(cells, 1, 3);
    const atStep = triptychCellsAtStep(stamps, 0, 3);
    expect(atStep.map((c) => c?.url || null)).toEqual(["/a.png", null, "/c.png"]);
    expect(filledTriptychPanes(atStep).map((p) => p.typeIndex)).toEqual([0, 2]);

    const preview = triptychPanesForLook(atStep, true);
    expect(preview).toHaveLength(3);
    expect(preview[1]?.cell).toBeNull();
    expect(preview.some((p) => p.cell?.url === "/a.png" && p.typeIndex === 1)).toBe(false);

    const feedStage = triptychPanesForLook(atStep, false);
    expect(feedStage).toHaveLength(2);
  });
});
