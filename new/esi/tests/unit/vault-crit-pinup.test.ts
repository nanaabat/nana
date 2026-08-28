/**
 * Crit + Pinup + Office Hours open-only (Fold leaves OH like a merged PR).
 */

import { describe, expect, it } from "vitest";
import {
  CONTRIBUTOR_SHEETS,
  partitionOfficeHoursBoard,
  pinupFolders,
  simulateStudioHappyPath,
  type SessionRow,
} from "@/lib/projects/office-hours-board";
import {
  CRIT_COPY,
  CRIT_VS_CHECKS,
  critHref,
  critNextAction,
} from "@/lib/projects/crit";
import {
  CHECKS_TAB_COPY,
  OFFICE_HOURS_TAB_COPY,
  PINUP_PROGRESS_COPY,
  isFoldedPinupStatus,
  isOpenPinupStatus,
} from "@/lib/projects/vault-process";
import { OFFICE_HOURS_COPY, OFFICE_HOURS_VS_PINUP } from "@/lib/projects/office-hours";
import {
  HUMAN_TEST_SCENARIOS,
  allStudioHumanTests,
  expandScenarioToStudioHumans,
  humanScenarioById,
} from "@/lib/projects/human-test-scenarios";

function boardFromHappyPath(): {
  open: SessionRow[];
  folded: SessionRow[];
  critTargets: SessionRow[];
} {
  const sim = simulateStudioHappyPath();
  return {
    open: sim.board.office_hours,
    folded: sim.board.pinup,
    critTargets: sim.board.office_hours.filter((r) => isOpenPinupStatus(r.status)),
  };
}

describe("Office Hours = open PR only", () => {
  it("copy says Folded leave the list", () => {
    expect(OFFICE_HOURS_TAB_COPY).toMatch(/leave this list|Pinup/i);
    expect(OFFICE_HOURS_COPY).toMatch(/Pinup/i);
    expect(OFFICE_HOURS_VS_PINUP).toMatch(/open/i);
  });

  it("happy path: Folded canopy not in Office Hours; is on Pinup", () => {
    const { open, folded } = boardFromHappyPath();
    expect(open.every((r) => isOpenPinupStatus(r.status))).toBe(true);
    expect(folded.every((r) => isFoldedPinupStatus(r.status))).toBe(true);
    expect(open.some((r) => r.sheet_key === "chinatown-massing.3dm")).toBe(false);
    expect(folded.some((r) => r.sheet_key === "chinatown-massing.3dm")).toBe(true);
    expect(pinupFolders(folded).map((f) => f.folder)).toContain("chinatown-massing.3dm");
  });

  it("Fold removes row from open partition", () => {
    const before: SessionRow[] = [
      {
        id: "oh-f",
        title: "Spec pack",
        status: "open",
        sheet_key: "specs.pdf",
        source_lane_key: "studio-f",
      },
      {
        id: "oh-c",
        title: "Runway",
        status: "open",
        sheet_key: "runway-look.ai",
        source_lane_key: "studio-c",
      },
    ];
    expect(partitionOfficeHoursBoard(before).office_hours).toHaveLength(2);

    const afterFold: SessionRow[] = [
      { ...before[0], status: "folded", updated_at: "2026-08-20T21:00:00.000Z" },
      before[1],
    ];
    const board = partitionOfficeHoursBoard(afterFold);
    expect(board.office_hours).toHaveLength(1);
    expect(board.office_hours[0].id).toBe("oh-c");
    expect(board.pinup).toHaveLength(1);
    expect(board.pinup[0].sheet_key).toBe("specs.pdf");
    expect(pinupFolders(afterFold).map((f) => f.folder)).toEqual(["specs.pdf"]);
  });
});

describe("Checks = workflow (short copy)", () => {
  it("Checks copy stays short and workflow-named", () => {
    expect(CHECKS_TAB_COPY.length).toBeLessThan(80);
    expect(CHECKS_TAB_COPY).toMatch(/GOS|pass|pending/i);
    expect(CHECKS_TAB_COPY).not.toMatch(/GitHub|Actions like/i);
  });
});

describe("Crit = open Office Hours only", () => {
  it("short Crit copy", () => {
    expect(CRIT_COPY.length).toBeLessThan(120);
    expect(CRIT_VS_CHECKS).toMatch(/workflow/i);
    expect(critHref("vault-1", { pinupId: "oh-1" })).toContain("tab=crit");
    expect(critNextAction("contributor")).toMatch(/Office Hours|Crit/i);
  });

  it("Crit targets match open Office Hours, never Folded", () => {
    const { open, folded, critTargets } = boardFromHappyPath();
    expect(critTargets).toHaveLength(open.length);
    expect(critTargets.some((r) => isFoldedPinupStatus(r.status))).toBe(false);
    for (const f of folded) {
      expect(critTargets.find((c) => c.id === f.id)).toBeUndefined();
    }
  });
});

describe("Pinup = Folded only", () => {
  it("Pinup copy is short", () => {
    expect(PINUP_PROGRESS_COPY.length).toBeLessThan(100);
    expect(PINUP_PROGRESS_COPY).toMatch(/Folded/i);
  });

  it("Pinup folders only from Folded rows", () => {
    const rows: SessionRow[] = [
      {
        id: "1",
        title: "Canopy",
        status: "folded",
        sheet_key: "chinatown-massing.3dm",
        updated_at: "2026-08-20T18:00:00.000Z",
      },
      {
        id: "2",
        title: "Runway",
        status: "open",
        sheet_key: "runway-look.ai",
        updated_at: "2026-08-20T19:00:00.000Z",
      },
    ];
    expect(pinupFolders(rows)).toEqual([
      { folder: "chinatown-massing.3dm", sessions: [rows[0]] },
    ]);
  });
});

describe("human scenarios · Crit + Pinup + Fold leave OH", () => {
  it("includes S15 and S16", () => {
    expect(humanScenarioById("S15_crit_open_only")).toBeTruthy();
    expect(humanScenarioById("S16_fold_leaves_oh")).toBeTruthy();
    expect(HUMAN_TEST_SCENARIOS.length).toBeGreaterThanOrEqual(17);
  });

  it("expands every scenario including Crit/Pinup to 6 humans", () => {
    for (const id of ["S3_contributor_crit", "S10_pinup_progress", "S15_crit_open_only", "S16_fold_leaves_oh"] as const) {
      const s = humanScenarioById(id)!;
      const six = expandScenarioToStudioHumans(s);
      expect(six).toHaveLength(6);
      expect(six.every((t) => t.steps.length > 0 && t.expect.length > 0)).toBe(true);
    }
  });

  it("total perspectives = scenarios × 6", () => {
    expect(allStudioHumanTests().length).toBe(HUMAN_TEST_SCENARIOS.length * 6);
  });

  it("S2 expects Folded leave Office Hours", () => {
    const s2 = humanScenarioById("S2_office_hours_happy")!;
    expect(s2.expect.some((e) => /leave|no longer|Pinup/i.test(e))).toBe(true);
  });

  it("contributor sheets still five crafts", () => {
    expect(CONTRIBUTOR_SHEETS.map((s) => s.craft).sort()).toEqual(
      ["architect", "engineer", "engineer", "fashion", "fashion"].sort()
    );
  });
});
