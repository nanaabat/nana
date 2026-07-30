import { describe, expect, it } from "vitest";
import {
  cellAt,
  clampProcessStamps,
  filledStepIndicesOnType,
  nextFilledStepOnType,
  primaryProcessFace,
  processTypeCount,
  processTypeLabel,
  resolveProcessCursor,
  showProcessBoard,
  type Ii1MediaStep,
  type Ii1ProcessStamp,
} from "@/lib/morpho/post-formats";

function m(id: string, url: string, label?: string): Ii1MediaStep {
  return { id, url, mediaKind: "image", label };
}

function matrix(): Ii1ProcessStamp[] {
  return clampProcessStamps([
    {
      id: "s1",
      label: "Sketch",
      face: m("t1s1", "/t1s1.png", "Object"),
      options: [
        m("t1s1", "/t1s1.png", "Object"),
        m("t2s1", "/t2s1.png", "Model"),
        m("t3s1", "/t3s1.png", "Studio"),
      ],
    },
    {
      id: "s2",
      label: "Prototype",
      face: m("t1s2", "/t1s2.png", "Object"),
      options: [
        m("t1s2", "/t1s2.png", "Object"),
        m("t2s2", "/t2s2.png", "Model"),
        // t3 empty at s2
      ],
    },
    {
      id: "s3",
      label: "Finish",
      face: m("t1s3", "/t1s3.png", "Object"),
      options: [
        m("t1s3", "/t1s3.png", "Object"),
        m("t2s3", "/t2s3.png", "Model"),
      ],
    },
    {
      id: "s4",
      label: "Install",
      face: m("t1s4", "/t1s4.png", "Object"),
      options: [m("t1s4", "/t1s4.png", "Object")],
    },
  ]);
}

describe("II.I process matrix (3T × 20S)", () => {
  it("reads type count and labels from option tracks", () => {
    const stamps = matrix();
    expect(processTypeCount(stamps)).toBe(3);
    expect(processTypeLabel(stamps, 0)).toBe("Object");
    expect(processTypeLabel(stamps, 1)).toBe("Model");
    expect(processTypeLabel(stamps, 2)).toBe("Studio");
    expect(showProcessBoard(stamps)).toBe(true);
  });

  it("keeps step when switching type when cell is filled", () => {
    const stamps = matrix();
    const at = resolveProcessCursor(stamps, 2, 1);
    expect(at?.step).toBe(2);
    expect(at?.type).toBe(1);
    expect(at?.media.url).toBe("/t2s3.png");
  });

  it("skips empty cells toward nearest filled on that type", () => {
    const stamps = matrix();
    // t3 only filled at s1; ask for t3 at s3 → land on s1
    const at = resolveProcessCursor(stamps, 2, 2);
    expect(at?.type).toBe(2);
    expect(at?.step).toBe(0);
    expect(at?.media.url).toBe("/t3s1.png");
  });

  it("plays only filled steps on the active type", () => {
    const stamps = matrix();
    expect(filledStepIndicesOnType(stamps, 1)).toEqual([0, 1, 2]);
    expect(nextFilledStepOnType(stamps, 1, 1, 1, true)).toBe(2);
    expect(nextFilledStepOnType(stamps, 1, 2, 1, true)).toBe(0);
    expect(nextFilledStepOnType(stamps, 0, 3, 1, false)).toBeNull();
    expect(cellAt(stamps, 3, 1)).toBeNull();
  });

  it("uses latest filled t1 cell as primary face", () => {
    const stamps = matrix();
    expect(primaryProcessFace(stamps)?.url).toBe("/t1s4.png");
  });

  it("clamps to 3 types and 20 steps", () => {
    const fat: Ii1ProcessStamp[] = Array.from({ length: 25 }, (_, i) => ({
      id: `s${i}`,
      face: m(`f${i}`, `/f${i}.png`),
      options: [
        m(`a${i}`, `/a${i}.png`, "A"),
        m(`b${i}`, `/b${i}.png`, "B"),
        m(`c${i}`, `/c${i}.png`, "C"),
        m(`d${i}`, `/d${i}.png`, "D"),
      ],
    }));
    const clamped = clampProcessStamps(fat);
    expect(clamped).toHaveLength(20);
    expect(clamped[0]?.options).toHaveLength(3);
  });
});
