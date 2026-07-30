import { describe, expect, it } from "vitest";
import { GOS_LANE_MAIN, GOS_MODE_HOST_DELTA, GOS_MODE_SHEET_FILE } from "@/lib/gos/types";

/**
 * Pure tip-dedupe logic mirrored from listGosLaneTips (keep in sync).
 * Full DB path covered by integration later.
 */
function laneTipsFromScan(
  scan: Array<{ sheet_key: string; mode: string; id: string; created_at: string }>
) {
  const seen = new Set<string>();
  const tips: typeof scan = [];
  for (const m of scan) {
    if (!m.sheet_key || seen.has(m.sheet_key)) continue;
    if (m.mode === GOS_MODE_HOST_DELTA) continue;
    seen.add(m.sheet_key);
    tips.push(m);
  }
  tips.sort((a, b) => a.sheet_key.localeCompare(b.sheet_key));
  return tips;
}

describe("GOS vault tips (one tip per sheet on a lane)", () => {
  it("keeps newest-first unique sheet_keys and skips host_delta", () => {
    const scan = [
      {
        id: "m3",
        sheet_key: "tower.3dm",
        mode: GOS_MODE_SHEET_FILE,
        created_at: "2026-07-16T12:00:00Z",
      },
      {
        id: "m2",
        sheet_key: "tower.3dm",
        mode: GOS_MODE_SHEET_FILE,
        created_at: "2026-07-16T11:00:00Z",
      },
      {
        id: "m1",
        sheet_key: "site.dwg",
        mode: GOS_MODE_SHEET_FILE,
        created_at: "2026-07-16T10:00:00Z",
      },
      {
        id: "h1",
        sheet_key: "tower.3dm",
        mode: GOS_MODE_HOST_DELTA,
        created_at: "2026-07-16T13:00:00Z",
      },
    ];
    // host_delta for tower would be first if we did not skip; scan order is newest-first
    // Put host_delta first to prove skip, then sheet tips.
    const reordered = [scan[3], scan[0], scan[1], scan[2]];
    const tips = laneTipsFromScan(reordered);
    expect(tips.map((t) => t.sheet_key)).toEqual(["site.dwg", "tower.3dm"]);
    expect(tips.find((t) => t.sheet_key === "tower.3dm")?.id).toBe("m3");
    expect(GOS_LANE_MAIN).toBe("main");
  });
});
