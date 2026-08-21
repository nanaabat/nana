/**
 * Extra studio human-test coverage: lanes, Fold gates, Pinup, vs Dropbox.
 */

import { describe, expect, it } from "vitest";
import {
  CONTRIBUTOR_SHEETS,
  STUDIO_HUMANS,
  VS_DROPBOX_COPY,
  VS_DROPBOX_EXPECT,
  assertCanFoldOfficeHours,
  assertCanOpenOfficeHours,
  assertPracticeFold,
  boardSummaryLine,
  canProcessAction,
  officeHoursCheckSeed,
  partitionOfficeHoursBoard,
  pinupFolders,
  sheetLaneForHuman,
  simulateStudioHappyPath,
  type SessionRow,
} from "@/lib/projects/office-hours-board";
import {
  HUMAN_TEST_SCENARIOS,
  allStudioHumanTests,
  expandScenarioToStudioHumans,
  humanScenarioById,
  humanTestCastLine,
} from "@/lib/projects/human-test-scenarios";
import { encodePinupBranch, foldHumanRequired, parsePinupBranch } from "@/lib/projects/pinup";

describe("studio · five contributor sheets + lanes", () => {
  it("every Contributor B–F has a unique sheet and lane", () => {
    const labels = STUDIO_HUMANS.filter((h) => h.role === "contributor").map((h) => h.label);
    expect(labels).toEqual(["B", "C", "D", "E", "F"]);
    for (const label of labels) {
      const slot = sheetLaneForHuman(label);
      expect(slot).toBeTruthy();
      expect(slot!.lane_key).toBe(`studio-${label.toLowerCase()}`);
    }
    expect(new Set(CONTRIBUTOR_SHEETS.map((s) => s.sheet_key)).size).toBe(5);
    expect(new Set(CONTRIBUTOR_SHEETS.map((s) => s.lane_key)).size).toBe(5);
  });

  it("pinup branch encodes sheet+lane like git branch for CAD", () => {
    for (const s of CONTRIBUTOR_SHEETS) {
      const enc = encodePinupBranch(s.sheet_key, s.lane_key);
      const parsed = parsePinupBranch(enc);
      expect(parsed).toEqual({ sheet_key: s.sheet_key, lane_key: s.lane_key });
    }
  });

  it("CAD sheets need host Fold; file sheets do not", () => {
    expect(foldHumanRequired("chinatown-massing.3dm")).toBe(true);
    expect(foldHumanRequired("structure.3dm")).toBe(true);
    expect(foldHumanRequired("runway-look.ai")).toBe(false);
    expect(foldHumanRequired("specs.pdf")).toBe(false);
    expect(foldHumanRequired("lookbook.indd")).toBe(false);
  });
});

describe("studio · concurrent Office Hours (no Dropbox collision)", () => {
  it("five Contributors can open Office Hours on different sheets at once", () => {
    const rows: SessionRow[] = CONTRIBUTOR_SHEETS.map((s, i) => ({
      id: `oh-${i}`,
      title: `${s.human} pass`,
      status: "open",
      sheet_key: s.sheet_key,
      source_lane_key: s.lane_key,
      created_by: `human-${s.human.toLowerCase()}`,
      updated_at: `2026-08-20T20:0${i}:00.000Z`,
    }));
    const board = partitionOfficeHoursBoard(rows);
    expect(board.office_hours).toHaveLength(5);
    expect(board.pinup).toHaveLength(0);
    expect(boardSummaryLine({ officeHoursCount: 5, pinupCount: 0 })).toMatch(/5 open/);

    for (const s of CONTRIBUTOR_SHEETS) {
      const open = assertCanOpenOfficeHours({
        role: "contributor",
        sheetKey: s.sheet_key,
        sourceMomentId: `seal-${s.human}`,
        title: `${s.human} pass`,
        sealLabel: `${s.human} tip`,
        sealSheetKey: s.sheet_key,
        existingOpenOnLane: false,
      });
      expect(open.ok).toBe(true);
    }
  });

  it("same sheet+lane blocks second open (unlike Dropbox overwrite)", () => {
    const s = CONTRIBUTOR_SHEETS[0];
    const denied = assertCanOpenOfficeHours({
      role: "contributor",
      sheetKey: s.sheet_key,
      sourceMomentId: "seal-2",
      title: "Second try",
      sealLabel: "Again",
      sealSheetKey: s.sheet_key,
      existingOpenOnLane: true,
    });
    expect(denied.ok).toBe(false);
    if (!denied.ok) expect(denied.code).toBe("duplicate_open");
  });

  it("after B Folds, Pinup folders by sheet_key; others stay open", () => {
    const rows: SessionRow[] = [
      {
        id: "oh-b",
        title: "Chinatown canopy entry",
        status: "folded",
        sheet_key: "chinatown-massing.3dm",
        source_lane_key: "studio-b",
        updated_at: "2026-08-20T18:00:00.000Z",
      },
      ...CONTRIBUTOR_SHEETS.slice(1).map((s, i) => ({
        id: `oh-${s.human}`,
        title: `${s.human} pass`,
        status: "open",
        sheet_key: s.sheet_key,
        source_lane_key: s.lane_key,
        updated_at: `2026-08-20T19:0${i}:00.000Z`,
      })),
    ];
    const board = partitionOfficeHoursBoard(rows);
    expect(board.pinup).toHaveLength(1);
    expect(board.office_hours).toHaveLength(4);
    expect(pinupFolders(rows).map((f) => f.folder)).toEqual(["chinatown-massing.3dm"]);
  });
});

describe("studio · Fold gates per human", () => {
  it("only Owner commits Fold; every Contributor can practice", () => {
    for (const h of STUDIO_HUMANS) {
      const practice = canProcessAction(h.role, "practice_fold");
      const fold = canProcessAction(h.role, "fold");
      if (h.role === "owner") {
        expect(practice).toBe(true);
        expect(fold).toBe(true);
      } else {
        expect(practice).toBe(true);
        expect(fold).toBe(false);
      }
    }
  });

  it("practice Fold reports needs_host for CAD lanes", () => {
    for (const s of CONTRIBUTOR_SHEETS) {
      const r = assertPracticeFold({
        role: "contributor",
        status: "open",
        sheetKey: s.sheet_key,
        sourceMomentId: "m1",
        sourceSheetKey: s.sheet_key,
        staleMain: false,
        checks: officeHoursCheckSeed(s.sheet_key),
      });
      expect(r.ok).toBe(true);
      expect(r.can_commit).toBe(false);
      expect(r.needs_host).toBe(foldHumanRequired(s.sheet_key));
    }
  });

  it("Owner Fold Mode B file ok; Contributor Fold denied", () => {
    const ok = assertCanFoldOfficeHours({
      role: "owner",
      status: "open",
      sheetKey: "runway-look.ai",
      sourceMomentId: "m1",
      sourceSheetKey: "runway-look.ai",
      staleMain: false,
      checks: officeHoursCheckSeed("runway-look.ai"),
    });
    expect(ok).toEqual({ ok: true, mode: "file" });

    const denied = assertCanFoldOfficeHours({
      role: "contributor",
      status: "open",
      sheetKey: "runway-look.ai",
      sourceMomentId: "m1",
      sourceSheetKey: "runway-look.ai",
      staleMain: false,
      checks: officeHoursCheckSeed("runway-look.ai"),
    });
    expect(denied.ok).toBe(false);
    if (!denied.ok) expect(denied.code).toBe("role");
  });

  it("stale main blocks Owner Fold and practice", () => {
    const fold = assertCanFoldOfficeHours({
      role: "owner",
      status: "open",
      sheetKey: "chinatown-massing.3dm",
      sourceMomentId: "m1",
      sourceSheetKey: "chinatown-massing.3dm",
      staleMain: true,
      checks: officeHoursCheckSeed("chinatown-massing.3dm"),
    });
    expect(fold.ok).toBe(false);
    if (!fold.ok) expect(fold.code).toBe("stale_main");

    const practice = assertPracticeFold({
      role: "contributor",
      status: "open",
      sheetKey: "chinatown-massing.3dm",
      sourceMomentId: "m1",
      sourceSheetKey: "chinatown-massing.3dm",
      staleMain: true,
      checks: officeHoursCheckSeed("chinatown-massing.3dm"),
    });
    expect(practice.ok).toBe(false);
    expect(practice.blocked_reason).toBe("stale_main");
  });
});

describe("studio · human scenarios completeness", () => {
  it("cast line lists Owner + five Contributors", () => {
    expect(humanTestCastLine()).toBe(
      "A=owner · B=contributor · C=contributor · D=contributor · E=contributor · F=contributor"
    );
  });

  it("every perspective has steps and expects", () => {
    const all = allStudioHumanTests();
    expect(all.length).toBe(HUMAN_TEST_SCENARIOS.length * 6);
    for (const t of all) {
      expect(t.steps.length).toBeGreaterThan(0);
      expect(t.expect.length).toBeGreaterThan(0);
      expect(t.title).toContain(t.human);
    }
  });

  it("S14 vs Dropbox is present for every human", () => {
    const s14 = humanScenarioById("S14_vs_dropbox")!;
    expect(s14.expect).toEqual([...VS_DROPBOX_EXPECT]);
    const six = expandScenarioToStudioHumans(s14);
    expect(six).toHaveLength(6);
    expect(six[1].steps[0]).toMatch(/chinatown-massing\.3dm/);
    expect(six[5].steps[0]).toMatch(/specs\.pdf/);
  });

  it("happy path sim stays Dropbox-safe", () => {
    const sim = simulateStudioHappyPath();
    expect(sim.vs_dropbox).toBe(VS_DROPBOX_COPY);
    expect(sim.sheets.map((s) => s.human).join("")).toBe("BCDEF");
    expect(sim.steps.some((s) => /Dropbox/i.test(s))).toBe(true);
  });
});
