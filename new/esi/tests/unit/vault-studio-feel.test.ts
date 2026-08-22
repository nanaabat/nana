/**
 * Human tests: Chronicle Time Machine scrub, Crit/Pinup studio feel, working Line.
 */

import { describe, expect, it } from "vitest";
import {
  CHINATOWN_CHRONICLE_PAGES,
  CHRONICLE_DISPLAY_COPY,
  assertChronicleTimeMachineReady,
  chroniclePageCount,
  chroniclePdfPages,
  chronicleRhinoCreatePages,
  scrubChronicleRatio,
  scrubChronicleTo,
} from "@/lib/projects/studio-chronicle-pages";
import {
  STUDIO_CRIT_FEEL_COPY,
  STUDIO_CRIT_MARKS,
  STUDIO_LINE_FEEL_COPY,
  STUDIO_LINE_TRANSCRIPT,
  STUDIO_PINUP_BOARD,
  STUDIO_PINUP_FEEL_COPY,
  assertStudioFeelReady,
  critMarksForOpenSessions,
  simulateStudioLineSend,
} from "@/lib/projects/studio-crit-pinup-feel";
import {
  HUMAN_TEST_SCENARIOS,
  allStudioHumanTests,
  expandScenarioToStudioHumans,
  humanScenarioById,
} from "@/lib/projects/human-test-scenarios";
import { simulateStudioHappyPath } from "@/lib/projects/office-hours-board";
import { isVaultPeople, vaultHubTabsForRole } from "@/lib/projects/vault-hub";
import { craftFromSheetKey, craftLabel, CRIT_CRAFT_WALL } from "@/lib/projects/studio-craft";
import {
  LOOKING_DIFF_COPY,
  PULL_FIRST_COPY,
  assertFieldPracticesReady,
  craftCheckNames,
} from "@/lib/projects/studio-field-practices";
import { assertAllFieldGatesFilled } from "@/lib/projects/studio-field-gates";
import {
  assertVaultChronicleParity,
  expandVaultChronicleHumanTests,
  VAULT_CHRONICLE_HUMAN_STEPS,
  vaultChronicleParityChecklist,
} from "@/lib/projects/vault-chronicle-parity";

describe("Chronicle · Time Machine display", () => {
  it("ready reel: Rhino create then PDF pages", () => {
    const gate = assertChronicleTimeMachineReady();
    expect(gate.ok).toBe(true);
    expect(chroniclePageCount()).toBe(CHINATOWN_CHRONICLE_PAGES.length);
    expect(chronicleRhinoCreatePages()[0].sheet_key).toBe("chinatown-massing.3dm");
    expect(chroniclePdfPages().length).toBeGreaterThanOrEqual(2);
    expect(CHRONICLE_DISPLAY_COPY).toMatch(/Time Machine|scrub/i);
  });

  it("scrub like pages from start to end", () => {
    expect(scrubChronicleTo(0).kind).toBe("rhino_create");
    expect(scrubChronicleTo(0).title).toMatch(/Create sheet in Rhino/i);
    const last = scrubChronicleTo(999);
    expect(last.kind).toBe("pdf");
    expect(scrubChronicleRatio(0).id).toBe("p01");
    expect(scrubChronicleRatio(1).id).toBe(CHINATOWN_CHRONICLE_PAGES.at(-1)!.id);
    const mid = scrubChronicleRatio(0.35);
    expect(mid.index).toBeGreaterThan(0);
    expect(mid.index).toBeLessThan(CHINATOWN_CHRONICLE_PAGES.length - 1);
  });

  it("order: first Rhino create before any PDF", () => {
    const firstPdf = CHINATOWN_CHRONICLE_PAGES.findIndex((p) => p.kind === "pdf");
    const firstRhino = CHINATOWN_CHRONICLE_PAGES.findIndex((p) => p.kind === "rhino_create");
    expect(firstRhino).toBeGreaterThanOrEqual(0);
    expect(firstPdf).toBeGreaterThan(firstRhino);
  });
});

describe("Crit + Pinup · real design studio feel", () => {
  it("feel copy sounds like desk review / wall", () => {
    expect(STUDIO_CRIT_FEEL_COPY).toMatch(/Crit|wall|desk/i);
    expect(STUDIO_PINUP_FEEL_COPY).toMatch(/wall|Pinup|Pull/i);
    expect(assertStudioFeelReady().ok).toBe(true);
  });

  it("Crit marks only map to open sessions (not Folded canopy)", () => {
    const openTitles = ["Structure grid", "Runway look for jury night", "Spec pack", "Lookbook boards"];
    const marks = critMarksForOpenSessions(openTitles);
    expect(marks.length).toBe(STUDIO_CRIT_MARKS.length);
    expect(marks.every((m) => m.on_session !== "Chinatown canopy entry")).toBe(true);
    const sim = simulateStudioHappyPath();
    expect(sim.board.pinup[0]?.title).toMatch(/canopy|Chinatown/i);
  });

  it("Pinup wall has Folded canopy board with Pull hint", () => {
    expect(STUDIO_PINUP_BOARD[0].sheet_key).toBe("chinatown-massing.3dm");
    expect(STUDIO_PINUP_BOARD[0].pull_hint).toMatch(/Pull/i);
  });
});

describe("Line · working during Crit and Pinup", () => {
  it("Vault, Direct, and Thread Line all present", () => {
    expect(STUDIO_LINE_FEEL_COPY).toMatch(/Line/i);
    const kinds = new Set(STUDIO_LINE_TRANSCRIPT.map((m) => m.kind));
    expect(kinds.has("vault")).toBe(true);
    expect(kinds.has("direct")).toBe(true);
    expect(kinds.has("thread")).toBe(true);
  });

  it("send appends a working Vault Line message", () => {
    const next = simulateStudioLineSend(STUDIO_LINE_TRANSCRIPT, {
      from_human: "A",
      body: "Pinup wall is up. Walk it.",
      at: "Day 3 · 14:30",
      kind: "vault",
    });
    expect(next).toHaveLength(STUDIO_LINE_TRANSCRIPT.length + 1);
    expect(next.at(-1)!.body).toMatch(/Pinup wall/i);
  });
});

describe("human scenarios S17–S19", () => {
  it("scenarios exist and expand to six humans each", () => {
    for (const id of ["S17_chronicle_scrub", "S18_pinup_wall", "S19_line_working"] as const) {
      const s = humanScenarioById(id)!;
      expect(s).toBeTruthy();
      const six = expandScenarioToStudioHumans(s);
      expect(six).toHaveLength(6);
      expect(six.every((t) => t.steps.length > 0)).toBe(true);
    }
  });

  it("total perspectives keep pace with scenario count", () => {
    expect(allStudioHumanTests().length).toBe(HUMAN_TEST_SCENARIOS.length * 6);
    expect(HUMAN_TEST_SCENARIOS.length).toBeGreaterThanOrEqual(28);
  });
});

describe("People members only + craft wall", () => {
  it("People tab only for vault members", () => {
    expect(isVaultPeople("contributor")).toBe(true);
    expect(isVaultPeople("viewer")).toBe(true);
    expect(isVaultPeople("none")).toBe(false);
    expect(vaultHubTabsForRole("none")).not.toContain("people");
    expect(vaultHubTabsForRole("contributor")).toContain("people");
  });

  it("craft desks cover architect fashion engineer", () => {
    expect(CRIT_CRAFT_WALL).toHaveLength(4);
    expect(craftLabel(craftFromSheetKey("chinatown-massing.3dm"))).toBe("Architect");
    expect(craftLabel(craftFromSheetKey("structure.3dm"))).toBe("Engineer CAD");
    expect(craftLabel(craftFromSheetKey("specs.pdf"))).toBe("Engineer docs");
  });
});

describe("field practices from studio talk", () => {
  it("covers Looking Diff, Sheet Claim, Pull first, fashion + clash", () => {
    const gate = assertFieldPracticesReady();
    expect(gate.ok).toBe(true);
    expect(craftCheckNames("fashion")).toContain("Look pack");
    expect(craftCheckNames("engineer_cad")).toContain("Clash Check");
    expect(PULL_FIRST_COPY).toMatch(/Pull first/i);
    expect(LOOKING_DIFF_COPY).toMatch(/Looking Diff/i);
  });

  it("S20–S24 expand to six humans each", () => {
    for (const id of [
      "S20_looking_diff",
      "S21_sheet_claim",
      "S22_fashion_look_pack",
      "S23_engineer_clash",
      "S24_pull_first",
    ] as const) {
      const s = humanScenarioById(id)!;
      expect(s).toBeTruthy();
      expect(expandScenarioToStudioHumans(s)).toHaveLength(6);
    }
  });

  it("all field gates filled", () => {
    const gate = assertAllFieldGatesFilled();
    expect(gate.missing).toEqual([]);
    expect(gate.ok).toBe(true);
    expect(gate.gates.every((g) => g.ok)).toBe(true);
  });

  it("vault Chronicle parity with Studio machine (tryesi gate)", () => {
    const parity = assertVaultChronicleParity(vaultChronicleParityChecklist());
    expect(parity.ok).toBe(true);
    expect(VAULT_CHRONICLE_HUMAN_STEPS.length).toBeGreaterThanOrEqual(8);
    expect(expandVaultChronicleHumanTests(["A", "B", "C", "D", "E", "F"])).toHaveLength(6);
  });

  it("S25–S27 expand for vault Chronicle tryesi gate", () => {
    for (const id of [
      "S25_vault_chronicle_parity",
      "S26_download_tip_open_cad",
      "S27_branch_scrub_now",
    ] as const) {
      const s = humanScenarioById(id)!;
      expect(s).toBeTruthy();
      expect(expandScenarioToStudioHumans(s)).toHaveLength(6);
    }
  });
});
