import { describe, expect, test } from "vitest";
import { mapFileToLane } from "@/lib/import/lane-mapping";

describe("lane mapping heuristics", () => {
  test("maps model extension to model lane", () => {
    const r = mapFileToLane({
      relativePath: "site/main.3dm",
      filename: "main.3dm",
      extension: ".3dm",
    });
    expect(r.lane).toBe("model");
    expect(r.confidence).toBeGreaterThanOrEqual(0.7);
  });

  test("maps drawings by filename hint", () => {
    const r = mapFileToLane({
      relativePath: "docs/final-section-v2.bin",
      filename: "final-section-v2.bin",
      extension: ".bin",
    });
    expect(r.lane).toBe("drawings");
  });

  test("falls back to other on tie", () => {
    const r = mapFileToLane({
      relativePath: "x/plan-board.unknown",
      filename: "plan-board.unknown",
      extension: ".unknown",
    });
    expect(r.lane).toBe("other");
  });
});
