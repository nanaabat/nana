import { describe, expect, it } from "vitest";
import {
  CONTRIBUTOR_SHEETS,
  STUDIO_HUMANS,
  VIEWER_HUMAN,
  VS_DROPBOX_COPY,
  assertCanFoldOfficeHours,
  assertPracticeFold,
  canProcessAction,
  officeHoursCheckSeed,
  simulateStudioHappyPath,
} from "@/lib/projects/office-hours-board";
import {
  HUMAN_TEST_SCENARIOS,
  allStudioHumanTests,
  countStudioHumanTests,
  expandScenarioToStudioHumans,
  humanScenarioById,
} from "@/lib/projects/human-test-scenarios";
import {
  DESK_COLLAB_MIN,
  DESK_PRODUCT_COPY,
  GOS_PRODUCT_COPY,
  OOO_PRODUCT_COPY,
  collabStackVersionMatrix,
  deskCollabVersionOk,
  readDeskPackageVersion,
  readGosCliPackageVersion,
  semverGte,
  teamStackAlignedForHumanTest,
} from "@/lib/projects/gos-collab-versions";
import { ECHO_SETUP_VERSION } from "@/lib/rhino/echo-setup-version";
import { canPracticeFold } from "@/lib/projects/vault-membership";
import { GOS_HASH_ALGO, GOS_LANE_MAIN } from "@/lib/gos/types";

describe("GOS ≠ Desk · stack for human tests", () => {
  it("names GOS as CAD git and Desk as shell", () => {
    expect(GOS_PRODUCT_COPY).toMatch(/Geometry Operating System/i);
    expect(GOS_PRODUCT_COPY).toMatch(/OOO/);
    expect(DESK_PRODUCT_COPY).toMatch(/not GOS/i);
    expect(OOO_PRODUCT_COPY).toMatch(/EchoSetup|OOO/);
  });

  it("GOS contracts exist (moments / main lane / hash)", () => {
    expect(GOS_HASH_ALGO).toBe("sha256");
    expect(GOS_LANE_MAIN).toBe("main");
  });

  it("Desk package meets collab floor (shell only)", () => {
    const desk = readDeskPackageVersion();
    expect(semverGte(desk, DESK_COLLAB_MIN)).toBe(true);
    expect(deskCollabVersionOk(desk)).toBe(true);
    expect(deskCollabVersionOk("0.7.11")).toBe(false);
  });

  it("team stack check passes on current builds", () => {
    const check = teamStackAlignedForHumanTest({
      deskVersion: readDeskPackageVersion(),
      echoSetupVersion: ECHO_SETUP_VERSION,
    });
    expect(check.gos_ok).toBe(true);
    expect(check.desk_ok).toBe(true);
    expect(check.ooo_ok).toBe(true);
    expect(check.ok).toBe(true);
    expect(readGosCliPackageVersion()).toMatch(/^\d+\.\d+\.\d+/);
  });

  it("matrix lists gos separate from desk", () => {
    const matrix = collabStackVersionMatrix();
    expect(matrix.map((r) => r.surface)).toContain("gos");
    expect(matrix.map((r) => r.surface)).toContain("desk");
    expect(matrix.map((r) => r.surface)).toContain("ooo_echo");
  });
});

describe("studio cast · 1 Owner + 5 Contributors", () => {
  it("cast size and sheet lanes", () => {
    expect(STUDIO_HUMANS).toHaveLength(6);
    expect(STUDIO_HUMANS[0].role).toBe("owner");
    expect(STUDIO_HUMANS.slice(1).every((h) => h.role === "contributor")).toBe(true);
    expect(CONTRIBUTOR_SHEETS).toHaveLength(5);
    expect(new Set(CONTRIBUTOR_SHEETS.map((s) => s.sheet_key)).size).toBe(5);
    expect(new Set(CONTRIBUTOR_SHEETS.map((s) => s.lane_key)).size).toBe(5);
    expect(VIEWER_HUMAN.label).toBe("G");
  });

  it("vs Dropbox promise is explicit", () => {
    expect(VS_DROPBOX_COPY).toMatch(/Not Dropbox or OneDrive/i);
    expect(VS_DROPBOX_COPY).toMatch(/lanes/i);
  });
});

describe("Contributor practice Fold", () => {
  const A = STUDIO_HUMANS[0];
  const B = STUDIO_HUMANS[1];

  it("practice vs commit", () => {
    expect(canPracticeFold(B.role)).toBe(true);
    expect(canProcessAction(B.role, "fold")).toBe(false);
    expect(canProcessAction(A.role, "fold")).toBe(true);
    expect(canPracticeFold(VIEWER_HUMAN.role)).toBe(false);
  });

  it("Mode B practice clear; CAD needs_host", () => {
    const file = assertPracticeFold({
      role: B.role,
      status: "open",
      sheetKey: "diagrams.ai",
      sourceMomentId: "s1",
      sourceSheetKey: "diagrams.ai",
      staleMain: false,
      checks: officeHoursCheckSeed("diagrams.ai"),
    });
    expect(file.ok).toBe(true);
    expect(file.can_commit).toBe(false);
    const cad = assertPracticeFold({
      role: B.role,
      status: "open",
      sheetKey: "building.3dm",
      sourceMomentId: "s1",
      sourceSheetKey: "building.3dm",
      staleMain: false,
      checks: officeHoursCheckSeed("building.3dm"),
    });
    expect(cad.needs_host).toBe(true);
    expect(
      assertCanFoldOfficeHours({
        role: B.role,
        status: "open",
        sheetKey: "diagrams.ai",
        sourceMomentId: "s1",
        sourceSheetKey: "diagrams.ai",
        staleMain: false,
        checks: officeHoursCheckSeed("diagrams.ai"),
        confirmKeepTheirs: true,
      }).ok
    ).toBe(false);
  });
});

describe("human tests · Owner+5 Contributors × every scenario + builds", () => {
  it("expands each scenario to 6 humans", () => {
    for (const scenario of HUMAN_TEST_SCENARIOS) {
      const six = expandScenarioToStudioHumans(scenario);
      expect(six).toHaveLength(6);
      expect(six.map((t) => t.human)).toEqual(["A", "B", "C", "D", "E", "F"]);
    }
    expect(countStudioHumanTests()).toBe(HUMAN_TEST_SCENARIOS.length * 6);
    expect(allStudioHumanTests().length).toBe(HUMAN_TEST_SCENARIOS.length * 6);
  });

  it("S1 and S14 teach sheets+lanes beat Dropbox", () => {
    const s1 = humanScenarioById("S1_everyone_adds_files")!;
    expect(s1.steps).toHaveLength(5);
    expect(s1.expect.some((e) => /Dropbox|OneDrive/i.test(e))).toBe(true);
    const s14 = humanScenarioById("S14_vs_dropbox")!;
    const six = expandScenarioToStudioHumans(s14);
    expect(six.every((t) => t.expect.some((e) => /Dropbox|lane|tip/i.test(e)))).toBe(true);
  });

  it("happy path: five sheets, five lanes, one Folded tip", () => {
    const sim = simulateStudioHappyPath();
    expect(sim.sheets).toHaveLength(5);
    expect(sim.folders[0]?.folder).toBe("chinatown-massing.3dm");
    expect(sim.board.office_hours).toHaveLength(4);
    expect(sim.vs_dropbox).toMatch(/Not Dropbox/);
  });
});
