/**
 * Shared vault hub chrome: tabs, role copy, sheet kind, Open host.
 * Web and Desk must use the same names. Never GitHub leftover tabs in designer UI.
 */

import type { ProjectRole } from "@/lib/db/project-access-types";
import { ESI_DESK_DOWNLOAD_HREF } from "@/lib/nav/site-nav";

export const VAULT_HUB_TABS = [
  "chronicle",
  "sheets",
  "office_hours",
  "checks",
  "crit",
  "pinups",
  "line",
  "people",
  "settings",
] as const;

export type VaultHubTab = (typeof VAULT_HUB_TABS)[number];

/** Default when URL does not pick a tab: Chronicle if history exists, else Sheets. */
export function resolveVaultHubDefaultTab(input: {
  sheetsCount: number;
  hasHistory: boolean;
}): VaultHubTab {
  if (input.hasHistory || input.sheetsCount > 0) return "chronicle";
  return "sheets";
}

/** Fallback when tab resolution fails. */
export const VAULT_HUB_DEFAULT_TAB: VaultHubTab = "chronicle";

/** Map leftover GitHub / older hub keys onto CAD tabs. */
export function normalizeVaultHubTab(raw: string | null | undefined): VaultHubTab {
  const t = String(raw || "").trim();
  if (t === "code" || t === "design" || t === "overview") return "sheets";
  // Open proposals: Office Hours (was Pinup / pull_requests)
  if (t === "pull_requests" || t === "reviews" || t === "office_hours" || t === "office-hours") {
    return "office_hours";
  }
  // Pinup tab = progress after Fold (folders + updates on main)
  if (t === "pinups" || t === "pinup" || t === "progress") return "pinups";
  if (t === "checks" || t === "check") return "checks";
  if (t === "crit" || t === "critics") return "crit";
  if (t === "issues" || t === "actions" || t === "projects" || t === "security" || t === "insights") {
    return "chronicle";
  }
  if ((VAULT_HUB_TABS as readonly string[]).includes(t)) return t as VaultHubTab;
  return VAULT_HUB_DEFAULT_TAB;
}

export function vaultHubTabLabel(tab: VaultHubTab): string {
  switch (tab) {
    case "chronicle":
      return "Moments";
    case "sheets":
      return "Sheets";
    case "office_hours":
      return "Office Hours";
    case "checks":
      return "Checks";
    case "crit":
      return "Crit";
    case "pinups":
      return "Pinup";
    case "line":
      return "Line";
    case "people":
      return "People";
    case "settings":
      return "Settings";
    default:
      return tab;
  }
}

/** People (and Settings manage) only for vault members. Public visitors do not see People. */
export function isVaultPeople(role: ProjectRole | string | null | undefined): boolean {
  const r = String(role || "").trim();
  return r === "owner" || r === "maintainer" || r === "contributor" || r === "reviewer" || r === "viewer";
}

export function vaultHubTabsForRole(role: ProjectRole | string | null | undefined): VaultHubTab[] {
  return VAULT_HUB_TABS.filter((t) => {
    if (t === "people" || t === "line") return isVaultPeople(role);
    if (t === "settings") return isVaultPeople(role);
    return true;
  });
}

export function shortenVaultId(id: string | null | undefined): string {
  const raw = String(id || "").trim();
  const compact = raw.replace(/-/g, "");
  if (compact.length < 12) return raw;
  return `${compact.slice(0, 8)}..${compact.slice(-6)}`;
}

export function productRoleLabel(role: ProjectRole | string | null | undefined): string {
  switch (String(role || "").trim()) {
    case "owner":
      return "Owner";
    case "maintainer":
      return "Maintainer";
    case "contributor":
      return "Contributor";
    case "reviewer":
      return "Reviewer";
    case "viewer":
      return "Viewer";
    default:
      return "Member";
  }
}

export function vaultRoleSentence(role: ProjectRole | string | null | undefined): string {
  switch (String(role || "").trim()) {
    case "owner":
      return "You own this vault. Invite people, Fold Office Hours to main, and change settings.";
    case "maintainer":
      return "You can invite people and Fold Office Hours to main.";
    case "contributor":
      return "Contributor: you Seal on a lane; you cannot overwrite main.";
    case "reviewer":
      return "You Land and critique in Crit and Office Hours. You do not Seal.";
    case "viewer":
      return "You can view seals. You cannot Seal or open Office Hours.";
    default:
      return "Open this vault to see sheets and seals.";
  }
}

export type SheetKind =
  | "model_3d"
  | "drawings"
  | "diagram"
  | "layout"
  | "drape"
  | "tech_pack"
  | "other";

export function sheetKindFromExt(filenameOrExt: string): SheetKind {
  const e = extOf(filenameOrExt);
  if (e === "3dm" || e === "rvt" || e === "skp" || e === "sldprt" || e === "sldasm") return "model_3d";
  if (e === "dwg" || e === "dxf") return "drawings";
  if (e === "ai" || e === "svg") return "diagram";
  if (e === "indd") return "layout";
  if (e === "zprj" || e === "zpac") return "drape";
  if (e === "pdf" || e === "png" || e === "jpg" || e === "jpeg") return "tech_pack";
  return "other";
}

export function sheetKindLabel(kind: SheetKind): string {
  switch (kind) {
    case "model_3d":
      return "3D model";
    case "drawings":
      return "Drawings";
    case "diagram":
      return "Diagram";
    case "layout":
      return "Layout";
    case "drape":
      return "Drape";
    case "tech_pack":
      return "Tech pack";
    default:
      return "Sheet";
  }
}

export type OpenHost = "rhino" | "illustrator" | "indesign" | "desk" | "gos-cli" | "download";

export function openHostFromTool(tool: string | null | undefined): OpenHost {
  const t = String(tool || "").trim().toLowerCase();
  if (t === "rhino" || t === "ooo-rhino") return "rhino";
  if (t === "illustrator" || t === "ai") return "illustrator";
  if (t === "indesign" || t === "indd") return "indesign";
  if (t === "gos-cli" || t === "cli") return "gos-cli";
  if (t === "desk" || t === "desktop" || t === "esi-desk") return "desk";
  return "download";
}

export function openHostFromSheetName(filename: string, tool?: string | null): OpenHost {
  if (tool) return openHostFromTool(tool);
  const e = extOf(filename);
  if (e === "3dm") return "rhino";
  if (e === "ai") return "illustrator";
  if (e === "indd") return "indesign";
  return "download";
}

export function openHostLabel(host: OpenHost): string {
  switch (host) {
    case "rhino":
      return "Open in Rhino";
    case "illustrator":
      return "Open in Illustrator";
    case "indesign":
      return "Open in InDesign";
    case "desk":
      return "Open in Desktop";
    case "gos-cli":
      return "Pull with GOS";
    default:
      return "Download tip";
  }
}

/** Hide Rhino as primary when the active sheet tip is not Rhino. */
export function primaryOpenActions(params: {
  sheetKey?: string | null;
  tool?: string | null;
  includeDesktop?: boolean;
}): { host: OpenHost; label: string; href?: string }[] {
  const sheet = String(params.sheetKey || "").trim();
  const host = sheet ? openHostFromSheetName(sheet, params.tool) : "desk";
  const out: { host: OpenHost; label: string; href?: string }[] = [];
  if (params.includeDesktop !== false) {
    out.push({ host: "desk", label: "Open in Desktop", href: ESI_DESK_DOWNLOAD_HREF });
  }
  if (host !== "desk" && host !== "download") {
    out.push({ host, label: openHostLabel(host) });
  } else if (host === "download" && sheet) {
    out.push({ host: "download", label: "Download tip" });
  }
  return out;
}

/** Overview primary next action by vault role. */
export function overviewNextAction(role: ProjectRole | string | null | undefined): string {
  switch (String(role || "").trim()) {
    case "contributor":
      return "Open CAD, Seal on your lane, then open Office Hours to main.";
    case "reviewer":
      return "Open Office Hours. Land the Seal, then Crit. You do not Seal.";
    case "owner":
    case "maintainer":
      return "Invite people, Fold Office Hours to main, and check Zip inbox if this vault has forks.";
    case "viewer":
      return "View seals. You cannot Seal or open Office Hours.";
    default:
      return "Open this vault to see sheets and seals.";
  }
}

export function sheetCountCopy(n: number): string {
  if (n <= 0) return "No sheets yet";
  if (n === 1) return "1 sheet";
  return `${n} sheets`;
}

function extOf(name: string): string {
  const n = String(name || "").trim().toLowerCase();
  const i = n.lastIndexOf(".");
  return i >= 0 ? n.slice(i + 1).replace(/^\./, "") : n.replace(/^\./, "");
}

