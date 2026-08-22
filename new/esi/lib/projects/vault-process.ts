/**
 * Vault process (designer language). GitHub is only a mental model.
 *
 * Seal → Office Hours → Checks → Crit → Fold → Pinup
 *
 * Office Hours = open proposal only (like an open PR). Folded sessions leave this list.
 * Pinup = after Fold (folders + updates on main).
 * Checks = workflow status on open Office Hours.
 * Crit = looking together before Fold.
 */

export const VAULT_PROCESS_STEPS = [
  "seal",
  "office_hours",
  "checks",
  "crit",
  "fold",
  "pinup",
] as const;

export type VaultProcessStep = (typeof VAULT_PROCESS_STEPS)[number];

export function vaultProcessStepLabel(step: VaultProcessStep): string {
  switch (step) {
    case "seal":
      return "Seal";
    case "office_hours":
      return "Office Hours";
    case "checks":
      return "Checks";
    case "crit":
      return "Crit";
    case "fold":
      return "Fold";
    case "pinup":
      return "Pinup";
    default:
      return step;
  }
}

export const VAULT_PROCESS_COPY =
  "Seal → Office Hours → Checks → Crit → Fold → Pinup.";

export const OFFICE_HOURS_TAB_COPY =
  "Open proposals (lane → main). Folded sessions leave this list and land on Pinup.";

export const CHECKS_TAB_COPY =
  "Workflow on open Office Hours. Pass / fail / pending before Fold. Craft rows: Looking Diff, Clash, Look pack.";

export const CRIT_TAB_COPY =
  "Studio Crit on open Office Hours or a Chronicle Seal. Trace stays on Looking; Land is separate.";

export const PINUP_PROGRESS_COPY =
  "Pinup wall: Folded boards by sheet. Walk it, then Pull first before the next Seal.";

export const CHECKS_VS_CRIT =
  "Checks = workflow. Crit = people looking.";

export function normalizeProcessTabAlias(raw: string): "checks" | "crit" | "office_hours" | "pinups" | null {
  const t = String(raw || "").trim();
  if (t === "checks" || t === "check") return "checks";
  if (t === "crit" || t === "critics") return "crit";
  if (t === "office_hours" || t === "office-hours" || t === "reviews" || t === "pull_requests") {
    return "office_hours";
  }
  if (t === "pinups" || t === "pinup" || t === "progress") return "pinups";
  return null;
}

export type ProcessCheckRow = {
  check_name: string;
  status: string;
  severity: string;
  summary: string;
};

export function summarizePinupChecks(checks: ProcessCheckRow[]): {
  pass: number;
  warn: number;
  fail: number;
  blocked: boolean;
  line: string;
} {
  let pass = 0;
  let warn = 0;
  let fail = 0;
  for (const c of checks) {
    const st = String(c.status || "");
    if (st === "fail") fail += 1;
    else if (st === "warn") warn += 1;
    else if (st === "pass") pass += 1;
  }
  const blocked = checks.some(
    (c) => String(c.status) === "fail" && String(c.severity) === "error"
  );
  const line = blocked
    ? `${fail} blocking · ${warn} warn · ${pass} pass`
    : warn
      ? `${warn} warn · ${pass} pass`
      : pass
        ? `${pass} pass`
        : "No checks yet";
  return { pass, warn, fail, blocked, line };
}

export function isFoldedPinupStatus(status: string | null | undefined): boolean {
  const st = String(status || "");
  return st === "merged" || st === "folded";
}

export function isOpenPinupStatus(status: string | null | undefined): boolean {
  const st = String(status || "");
  return st !== "merged" && st !== "folded" && st !== "closed";
}

export function checkNameLabel(name: string): string {
  switch (String(name || "")) {
    case "visual_preview_readiness":
      return "Look readiness";
    case "format_capability_gate":
      return "Format gate";
    case "merge_envelope_risk":
      return "Zip risk";
    case "spatial_bbox_overlap":
    case "geometry_overlap_risk":
      return "Spatial overlap";
    case "look_pack":
      return "Look pack";
    case "clash":
      return "Clash Check";
    case "seal_note":
      return "Seal note";
    case "sheet_claim":
      return "Sheet Claim";
    case "looking_diff":
      return "Looking Diff";
    case "pages_named":
      return "Pages named";
    case "look":
      return "Look";
    case "format":
      return "Format";
    case "crit":
      return "Crit open";
    default:
      return name.replace(/_/g, " ");
  }
}
