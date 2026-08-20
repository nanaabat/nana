import { describe, expect, it } from "vitest";
import {
  focalForLook,
  isDefaultIi1Focal,
  normalizeIi1Focal,
  panIi1Focal,
  parseIi1StoredFocal,
  pinchIi1Focal,
  serializeIi1Focal,
  serializeIi1StoredFocal,
  zoomIi1Focal,
} from "@/lib/morpho/media-focal";
import { parseProcessDrafts } from "@/lib/db/process-stamps";

describe("media focal", () => {
  it("normalizes string and object focals", () => {
    expect(normalizeIi1Focal("20 80 1.5")).toEqual({ x: 20, y: 80, zoom: 1.5 });
    expect(normalizeIi1Focal({ x: -10, y: 140, zoom: 9 })).toEqual({ x: 0, y: 100, zoom: 3 });
    expect(isDefaultIi1Focal(normalizeIi1Focal(null))).toBe(true);
  });

  it("keeps look 1 and look 3 crops independent", () => {
    const packed = serializeIi1StoredFocal({ x: 20, y: 80, zoom: 1.4 }, { x: 10, y: 90, zoom: 2 });
    expect(packed).toBe("20.0 80.0 1.40 10.0 90.0 2.00");
    const parsed = parseIi1StoredFocal(packed);
    expect(parsed.single).toEqual({ x: 20, y: 80, zoom: 1.4 });
    expect(parsed.matrix).toEqual({ x: 10, y: 90, zoom: 2 });
    expect(normalizeIi1Focal(packed)).toEqual({ x: 20, y: 80, zoom: 1.4 });
    expect(focalForLook({ focal: parsed.single, focalMatrix: parsed.matrix }, "single")).toEqual(
      parsed.single,
    );
    expect(focalForLook({ focal: parsed.single, focalMatrix: parsed.matrix }, "matrix")).toEqual(
      parsed.matrix,
    );
    expect(
      focalForLook({ focal: parsed.single }, "matrix", { inheritSingle: false }),
    ).toBeUndefined();
    expect(parseIi1StoredFocal("30 70 1.40").matrix).toBeUndefined();
    expect(serializeIi1StoredFocal({ x: 30, y: 70, zoom: 1.4 }, { x: 50, y: 50, zoom: 1 })).toBe(
      "30.0 70.0 1.40 50.0 50.0 1.00",
    );
  });

  it("pans and zooms inside the slot", () => {
    const panned = panIi1Focal({ x: 50, y: 50, zoom: 1.4 }, 40, 0, { w: 100, h: 100 });
    expect(panned.x).toBeLessThan(50);
    expect(zoomIi1Focal(panned, 2.2).zoom).toBe(2.2);
  });

  it("pinches out to zoom", () => {
    const next = pinchIi1Focal({ x: 50, y: 50, zoom: 1 }, 40, 80);
    expect(next.zoom).toBe(2);
  });

  it("keeps focal on process drafts so the owner crop posts with the cell", () => {
    const drafts = parseProcessDrafts([
      {
        label: "STEP",
        options: [
          { label: "T1", mediaUrl: "s3m:a", sortOrder: 0, focal: "30 70 1.40" },
          { label: "T2", mediaUrl: "s3m:b", sortOrder: 1, focal: { x: 10, y: 90, zoom: 2 } },
          {
            label: "T3",
            mediaUrl: "s3m:c",
            sortOrder: 2,
            focal: "20 80 1.40 15 25 1.50",
          },
        ],
      },
    ]);
    expect(drafts[0]?.options[0]?.focal).toBe("30.0 70.0 1.40");
    expect(drafts[0]?.options[1]?.focal).toBe("10.0 90.0 2.00");
    expect(drafts[0]?.options[2]?.focal).toBe("20.0 80.0 1.40 15.0 25.0 1.50");
  });
});
