/**
 * Pure process rules for Office Hours → Checks → Crit → Fold → Pinup.
 * Backend storage stays pull_requests; product surfaces split here.
 *
 * Studio cast (human tests):
 * A Owner (invite, Fold, settings; may also add files)
 * B C D E F Contributors (five people, each own sheet + lane)
 * Optional G Viewer for watch-only edge cases
 *
 * Promise vs Dropbox / OneDrive: one vault, one sheet tip after Fold,
 * personal lanes so nobody overwrites main by dropping files in a folder.
 */

import type { ProjectRole } from "@/lib/db/project-access-types";
import {
  canCritiquePinup,
  canGosSealVault,
  canMergePr,
  canOpenPr,
  canReviewPr,
} from "@/lib/projects/vault-membership";
import {
  isFoldedPinupStatus,
  isOpenPinupStatus,
  summarizePinupChecks,
  type ProcessCheckRow,
} from "@/lib/projects/vault-process";
import { foldHumanRequired, namedSealRequired } from "@/lib/projects/pinup";
import { mergeBlockedByDesignChecks } from "@/lib/projects/vault-reviews";
import { craftFromSheetKey } from "@/lib/projects/studio-craft";

export type StudioHuman = {
  id: string;
  label: string;
  role: ProjectRole;
  /** What they bring to the studio (files / Fold). */
  job: string;
};

/** Owner + five Contributors. */
export const STUDIO_HUMANS: StudioHuman[] = [
  { id: "human-a", label: "A", role: "owner", job: "Owns vault, invites, Folds, settings" },
  { id: "human-b", label: "B", role: "contributor", job: "Adds CAD / sheets, Seals, opens Office Hours" },
  { id: "human-c", label: "C", role: "contributor", job: "Adds CAD / sheets, Seals, opens Office Hours" },
  { id: "human-d", label: "D", role: "contributor", job: "Adds CAD / sheets, Seals, opens Office Hours" },
  { id: "human-e", label: "E", role: "contributor", job: "Adds CAD / sheets, Seals, opens Office Hours" },
  { id: "human-f", label: "F", role: "contributor", job: "Adds CAD / sheets, Seals, opens Office Hours" },
];

/** @deprecated Use STUDIO_HUMANS (now Owner + 5 Contributors). */
export const FIVE_HUMANS = STUDIO_HUMANS;

export const VIEWER_HUMAN: StudioHuman = {
  id: "human-g",
  label: "G",
  role: "viewer",
  job: "Watch only (not on the contributor team)",
};

/** Each Contributor's sheet + personal lane (branch). Chinatown competition studio. */
export type ContributorSheetLane = {
  human: string;
  sheet_key: string;
  lane_key: string;
  kind: "cad" | "draw" | "layout" | "doc";
  craft: "architect" | "fashion" | "engineer";
  label: string;
};

export const CONTRIBUTOR_SHEETS: ContributorSheetLane[] = [
  {
    human: "B",
    sheet_key: "chinatown-massing.3dm",
    lane_key: "studio-b",
    kind: "cad",
    craft: "architect",
    label: "Architect · massing",
  },
  {
    human: "C",
    sheet_key: "runway-look.ai",
    lane_key: "studio-c",
    kind: "draw",
    craft: "fashion",
    label: "Fashion · look",
  },
  {
    human: "D",
    sheet_key: "lookbook.indd",
    lane_key: "studio-d",
    kind: "layout",
    craft: "fashion",
    label: "Fashion · lookbook",
  },
  {
    human: "E",
    sheet_key: "structure.3dm",
    lane_key: "studio-e",
    kind: "cad",
    craft: "engineer",
    label: "Engineer · structure",
  },
  {
    human: "F",
    sheet_key: "specs.pdf",
    lane_key: "studio-f",
    kind: "doc",
    craft: "engineer",
    label: "Engineer · specs",
  },
];

export function sheetLaneForHuman(label: string): ContributorSheetLane | null {
  return CONTRIBUTOR_SHEETS.find((r) => r.human === label) || null;
}

/** Why GOS studio beats shared-folder sync. */
export const VS_DROPBOX_COPY =
  "Not Dropbox or OneDrive: one vault, one tip per sheet after Fold. Contributors Seal on personal lanes. Nobody overwrites main by dropping a file into a shared folder.";

export const VS_DROPBOX_EXPECT = [
  "Different sheets at once without file-name wars (building v2 FINAL.3dm)",
  "Each Contributor keeps a lane (branch); main only moves on Owner Fold",
  "Pull / Land gets the exact sealed tip, not a stale copy from a sync client",
  "Office Hours + Crit before Fold; Dropbox has no Checks gate",
] as const;

export type ProcessAction =
  | "seal_lane"
  | "add_sheet"
  | "open_office_hours"
  | "crit"
  | "approve"
  | "fold"
  | "practice_fold"
  | "invite"
  | "read_pinup_progress"
  | "read_checks";

export function canProcessAction(role: ProjectRole, action: ProcessAction): boolean {
  switch (action) {
    case "seal_lane":
    case "add_sheet":
      return canGosSealVault(role);
    case "open_office_hours":
      return canOpenPr(role);
    case "crit":
      return canCritiquePinup(role);
    case "approve":
      return canReviewPr(role);
    case "fold":
    case "invite":
      return canMergePr(role);
    case "practice_fold":
      return canOpenPr(role) || canMergePr(role);
    case "read_pinup_progress":
    case "read_checks":
      return role !== "none";
    default:
      return false;
  }
}

export type SessionRow = {
  id: string;
  title: string;
  status: string;
  sheet_key?: string | null;
  source_lane_key?: string | null;
  created_by?: string;
  updated_at?: string;
  created_at?: string;
};

export function partitionOfficeHoursBoard(rows: SessionRow[]): {
  office_hours: SessionRow[];
  pinup: SessionRow[];
  closed: SessionRow[];
} {
  const office_hours: SessionRow[] = [];
  const pinup: SessionRow[] = [];
  const closed: SessionRow[] = [];
  for (const row of rows) {
    if (isOpenPinupStatus(row.status)) office_hours.push(row);
    else if (isFoldedPinupStatus(row.status)) pinup.push(row);
    else closed.push(row);
  }
  pinup.sort((a, b) =>
    String(b.updated_at || b.created_at || "").localeCompare(String(a.updated_at || a.created_at || ""))
  );
  return { office_hours, pinup, closed };
}

export function pinupFolders(rows: SessionRow[]): Array<{ folder: string; sessions: SessionRow[] }> {
  const map = new Map<string, SessionRow[]>();
  for (const row of rows.filter((r) => isFoldedPinupStatus(r.status))) {
    const folder = String(row.sheet_key || "main").trim() || "main";
    const list = map.get(folder) || [];
    list.push(row);
    map.set(folder, list);
  }
  return Array.from(map.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([folder, sessions]) => ({ folder, sessions }));
}

export type OpenOfficeHoursDenial =
  | { ok: true }
  | {
      ok: false;
      code:
        | "role"
        | "unnamed_seal"
        | "duplicate_open"
        | "missing_fields"
        | "wrong_sheet";
      message: string;
    };

export function assertCanOpenOfficeHours(params: {
  role: ProjectRole;
  sheetKey: string;
  sourceMomentId: string;
  title: string;
  sealLabel: string | null | undefined;
  sealSheetKey: string | null | undefined;
  existingOpenOnLane: boolean;
}): OpenOfficeHoursDenial {
  if (!canOpenPr(params.role)) {
    return { ok: false, code: "role", message: "You do not have permission to open Office Hours." };
  }
  if (!params.sheetKey.trim() || !params.sourceMomentId.trim() || !params.title.trim()) {
    return { ok: false, code: "missing_fields", message: "sheet, Seal, and title are required." };
  }
  if (!namedSealRequired(params.sealLabel)) {
    return { ok: false, code: "unnamed_seal", message: "Open Office Hours on a named Seal, not an empty moment." };
  }
  if (params.sealSheetKey && params.sealSheetKey !== params.sheetKey) {
    return { ok: false, code: "wrong_sheet", message: "Seal does not belong to this sheet." };
  }
  if (params.existingOpenOnLane) {
    return {
      ok: false,
      code: "duplicate_open",
      message: "This sheet already has open Office Hours on that lane. Seal again to update its tip, or close it.",
    };
  }
  return { ok: true };
}

export type FoldOfficeHoursDenial =
  | { ok: true; mode: "host" | "file" }
  | {
      ok: false;
      code: "role" | "already_folded" | "stale_main" | "checks" | "missing_seal" | "cross_sheet";
      message: string;
      needs_host?: boolean;
    };

export function assertCanFoldOfficeHours(params: {
  role: ProjectRole;
  status: string;
  sheetKey: string | null | undefined;
  sourceMomentId: string | null | undefined;
  sourceSheetKey: string | null | undefined;
  staleMain: boolean;
  checks: ProcessCheckRow[];
  confirmKeepTheirs?: boolean;
}): FoldOfficeHoursDenial {
  if (!canMergePr(params.role)) {
    return { ok: false, code: "role", message: "Only owners and maintainers can Fold to main." };
  }
  if (isFoldedPinupStatus(params.status)) {
    return { ok: false, code: "already_folded", message: "Office Hours already folded." };
  }
  if (!params.sheetKey || !params.sourceMomentId) {
    return { ok: false, code: "missing_seal", message: "Office Hours is missing a sheet Seal." };
  }
  if (params.sourceSheetKey && params.sourceSheetKey !== params.sheetKey) {
    return {
      ok: false,
      code: "cross_sheet",
      message: "Fold is same-sheet only. Never Zip across different files.",
    };
  }
  if (params.staleMain) {
    return {
      ok: false,
      code: "stale_main",
      message: "Main moved on this sheet. Land new main and Zip again.",
    };
  }
  const hostRequired = foldHumanRequired(params.sheetKey);
  const checkGate = mergeBlockedByDesignChecks(params.checks);
  if (checkGate.blocked && !params.confirmKeepTheirs) {
    return {
      ok: false,
      code: "checks",
      message: checkGate.message || "Checks still block Fold.",
      needs_host: checkGate.human_required || hostRequired,
    };
  }
  if (hostRequired) {
    return { ok: true, mode: "host" };
  }
  return { ok: true, mode: "file" };
}

/** Practice Fold: Contributors dry-run gates; cannot commit. */
export function assertPracticeFold(params: {
  role: ProjectRole;
  status: string;
  sheetKey: string | null | undefined;
  sourceMomentId: string | null | undefined;
  sourceSheetKey: string | null | undefined;
  staleMain: boolean;
  checks: ProcessCheckRow[];
}): {
  ok: boolean;
  can_commit: boolean;
  needs_host: boolean;
  blocked_reason?: string;
  message?: string;
} {
  const can_commit = canMergePr(params.role);
  const practiceAllowed = canOpenPr(params.role) || can_commit;
  if (!practiceAllowed) {
    return {
      ok: false,
      can_commit: false,
      needs_host: false,
      blocked_reason: "role",
      message: "Your role cannot Practice Fold.",
    };
  }
  if (isFoldedPinupStatus(params.status)) {
    return {
      ok: false,
      can_commit,
      needs_host: false,
      blocked_reason: "already_folded",
      message: "Already Folded. See Pinup.",
    };
  }
  if (!params.sheetKey || !params.sourceMomentId) {
    return {
      ok: false,
      can_commit,
      needs_host: false,
      blocked_reason: "missing_seal",
      message: "Office Hours is missing a sheet Seal.",
    };
  }
  if (params.sourceSheetKey && params.sourceSheetKey !== params.sheetKey) {
    return {
      ok: false,
      can_commit,
      needs_host: false,
      blocked_reason: "cross_sheet",
      message: "Fold is same-sheet only.",
    };
  }
  if (params.staleMain) {
    return {
      ok: false,
      can_commit,
      needs_host: false,
      blocked_reason: "stale_main",
      message: "Main moved on this sheet. Land new main and Zip again.",
    };
  }
  const needs_host = foldHumanRequired(params.sheetKey);
  return {
    ok: true,
    can_commit,
    needs_host,
    message: can_commit
      ? needs_host
        ? "Practice clear. Commit Fold on host."
        : "Practice clear. You can commit Fold."
      : needs_host
        ? "Practice clear. Host Fold needed; only Owner commits."
        : "Practice clear. Only Owner commits Fold.",
  };
}

export function officeHoursCheckSeed(sheetKey: string): ProcessCheckRow[] {
  const host = foldHumanRequired(sheetKey);
  const craft = craftFromSheetKey(sheetKey);
  const rows: ProcessCheckRow[] = [
    {
      check_name: "seal_note",
      status: "pass",
      severity: "error",
      summary: "Seal note present (one line what changed).",
    },
    {
      check_name: "sheet_claim",
      status: "pass",
      severity: "info",
      summary: "Lane Sheet Claim is clear.",
    },
    {
      check_name: "look",
      status: "pass",
      severity: "info",
      summary: "Seal look is named and readable.",
    },
    {
      check_name: "format",
      status: host ? "pending" : "pass",
      severity: host ? "warn" : "info",
      summary: host ? "CAD Fold needs host Zip." : "File Fold is Mode B.",
    },
    {
      check_name: "crit",
      status: "pass",
      severity: "info",
      summary: "Thread Line is open for Crit on this Office Hours session.",
    },
  ];
  if (craft === "fashion") {
    rows.push({
      check_name: "look_pack",
      status: "pending",
      severity: "error",
      summary: "Look pack / color story pending before Fold.",
    });
  }
  if (craft === "engineer_cad") {
    rows.push({
      check_name: "clash",
      status: "pending",
      severity: "error",
      summary: "Clash Check pending host confirm before Fold.",
    });
  }
  if (craft === "architect") {
    rows.push({
      check_name: "looking_diff",
      status: "pass",
      severity: "info",
      summary: "Looking Diff available on Chronicle for this sheet.",
    });
  }
  if (craft === "engineer_docs") {
    rows.push({
      check_name: "pages_named",
      status: "pass",
      severity: "info",
      summary: "Spec pages named for Pinup.",
    });
  }
  return rows;
}

export function boardSummaryLine(params: {
  officeHoursCount: number;
  pinupCount: number;
  checks?: ProcessCheckRow[];
}): string {
  const parts = [
    `${params.officeHoursCount} open Office Hours`,
    `${params.pinupCount} on Pinup (main)`,
  ];
  if (params.checks?.length) {
    parts.push(summarizePinupChecks(params.checks).line);
  }
  return parts.join(" · ");
}

/**
 * Pretend studio: 1 Owner + 5 Contributors, each on a different sheet + lane.
 * More seamless than Dropbox: lanes isolate work; Fold commits one tip.
 */
export function simulateStudioHappyPath(): {
  steps: string[];
  board: ReturnType<typeof partitionOfficeHoursBoard>;
  folders: ReturnType<typeof pinupFolders>;
  sheets: ContributorSheetLane[];
  vs_dropbox: string;
} {
  const steps: string[] = [];
  const [A, ...contributors] = STUDIO_HUMANS;
  const sheets = CONTRIBUTOR_SHEETS;

  steps.push(
    `${A.label} owns vault; invites ${contributors.map((h) => h.label).join(" ")} as Contributors (5 people, each own sheet+lane)`
  );
  steps.push(VS_DROPBOX_COPY);

  for (const h of contributors) {
    expectAction(h.role, "add_sheet", true, steps, `${h.label} can add sheets / Seal`);
    expectAction(h.role, "fold", false, steps, `${h.label} cannot Fold (Owner only)`);
    const slot = sheetLaneForHuman(h.label)!;
    steps.push(`${h.label} Seals ${slot.sheet_key} on lane ${slot.lane_key} (personal branch)`);
  }
  expectAction(A.role, "invite", true, steps, "A invites teammates");
  expectAction(A.role, "fold", true, steps, "A Folds after Checks");

  const open = assertCanOpenOfficeHours({
    role: "contributor",
    sheetKey: sheets[0].sheet_key,
    sourceMomentId: "seal-b1",
    title: "Chinatown canopy entry",
    sealLabel: "Canopy",
    sealSheetKey: sheets[0].sheet_key,
    existingOpenOnLane: false,
  });
  if (!open.ok) throw new Error(open.message);
  steps.push(`B opens Office Hours on ${sheets[0].sheet_key} / ${sheets[0].lane_key} ✓`);

  expectAction("contributor", "crit", true, steps, "C Crits B on Thread Line (Contributor Crit)");

  const rows: SessionRow[] = [
    {
      id: "oh-1",
      title: "Chinatown canopy entry",
      status: "folded",
      sheet_key: sheets[0].sheet_key,
      source_lane_key: sheets[0].lane_key,
      created_by: "human-b",
      updated_at: "2026-08-20T18:00:00.000Z",
    },
    ...sheets.slice(1).map((s, i) => ({
      id: `oh-${i + 2}`,
      title: `${s.label}`,
      status: "open",
      sheet_key: s.sheet_key,
      source_lane_key: s.lane_key,
      created_by: `human-${s.human.toLowerCase()}`,
      updated_at: `2026-08-20T19:${String(i).padStart(2, "0")}:00.000Z`,
    })),
  ];

  const board = partitionOfficeHoursBoard(rows);
  if (board.office_hours.length !== 4) {
    throw new Error(`expected 4 open Office Hours (C–F), got ${board.office_hours.length}`);
  }
  if (board.pinup.length !== 1 || board.pinup[0].sheet_key !== "chinatown-massing.3dm") {
    throw new Error("expected B's chinatown-massing.3dm Folded on Pinup");
  }
  // No Dropbox collision: five distinct sheet_keys
  const keys = new Set(sheets.map((s) => s.sheet_key));
  if (keys.size !== 5) throw new Error("contributor sheets must be distinct");
  const lanes = new Set(sheets.map((s) => s.lane_key));
  if (lanes.size !== 5) throw new Error("contributor lanes must be distinct");

  steps.push(
    `Pinup shows ${board.pinup.length} Folded; Office Hours still has ${board.office_hours.length} open (C–F)`
  );
  steps.push("Chinatown competition: architect + fashion + engineers · five sheets · five lanes · one Folded tip");

  return {
    steps,
    board,
    folders: pinupFolders(board.pinup),
    sheets,
    vs_dropbox: VS_DROPBOX_COPY,
  };
}

/** @deprecated Use simulateStudioHappyPath */
export function simulateFiveHumansHappyPath() {
  return simulateStudioHappyPath();
}

function expectAction(
  role: ProjectRole,
  action: ProcessAction,
  want: boolean,
  steps: string[],
  note: string
) {
  const got = canProcessAction(role, action);
  if (got !== want) {
    throw new Error(`process action ${action} for ${role}: expected ${want}, got ${got} (${note})`);
  }
  steps.push(`${note} ✓`);
}
