/**
 * Vault details Chronicle must be the same Time Machine machine as Studio
 * (bezel, filmstrip, scrub, Download tip, Open in CAD) before tryesi Promote.
 */

export const VAULT_CHRONICLE_PARITY_COPY =
  "Scrub process, download exact tip, Open in CAD when Desk/Echo can open the sheet.";

export const VAULT_CHRONICLE_ACTIONS = [
  "open_moment",
  "refresh",
  "download_tip",
  "open_in_cad",
  "looking_diff",
  "full_chronicle",
  "fork",
] as const;

export type VaultChronicleAction = (typeof VAULT_CHRONICLE_ACTIONS)[number];

export type VaultChronicleParityChecklist = {
  uses_machine_display: boolean;
  has_open_in_studio: boolean;
  has_scrub_filmstrip: boolean;
  has_download_tip: boolean;
  has_open_in_cad: boolean;
  has_refresh_on_new_seal: boolean;
  has_branch_tabs: boolean;
  primary_not_memory_panel: boolean;
};

export function vaultChronicleParityChecklist(
  overrides?: Partial<VaultChronicleParityChecklist>
): VaultChronicleParityChecklist {
  return {
    uses_machine_display: true,
    has_open_in_studio: true,
    has_scrub_filmstrip: true,
    has_download_tip: true,
    has_open_in_cad: true,
    has_refresh_on_new_seal: true,
    has_branch_tabs: true,
    primary_not_memory_panel: true,
    ...overrides,
  };
}

export function assertVaultChronicleParity(
  checklist: VaultChronicleParityChecklist = vaultChronicleParityChecklist()
): { ok: boolean; missing: string[] } {
  const missing: string[] = [];
  if (!checklist.uses_machine_display) missing.push("ChronicleMachineDisplay");
  if (!checklist.has_open_in_studio) missing.push("Open in Studio");
  if (!checklist.has_scrub_filmstrip) missing.push("scrub + filmstrip");
  if (!checklist.has_download_tip) missing.push("Download tip");
  if (!checklist.has_open_in_cad) missing.push("Open in CAD");
  if (!checklist.has_refresh_on_new_seal) missing.push("Refresh on new Seal");
  if (!checklist.has_branch_tabs) missing.push("branch tabs");
  if (!checklist.primary_not_memory_panel) missing.push("primary not memory panel");
  return { ok: missing.length === 0, missing };
}

/** Human-test steps for vault details Chronicle (screenshot parity). */
export const VAULT_CHRONICLE_HUMAN_STEPS = [
  "Open vault details → Chronicle tab",
  "Confirm bezel shows vault title + vNN / vNN + NOW on tip",
  "Scrub filmstrip (CMD / FILE / still thumbnails)",
  "Drag scrub rail from early tip to NOW",
  "Confirm viewport still updates without Land",
  "Download exact tip when canDownload",
  "Open in CAD / Rhino when host available",
  "Refresh after a new Seal; tip snaps to NOW",
  "Looking Diff: pick A and B, optional color Changes, exit without Land",
  "Open in Studio link opens same vault machine",
] as const;

export function expandVaultChronicleHumanTests(humans: string[]): Array<{
  human: string;
  steps: string[];
  expect: string[];
}> {
  return humans.map((human) => ({
    human,
    steps: [...VAULT_CHRONICLE_HUMAN_STEPS],
    expect: [
      "Vault Chronicle === Studio Time Machine",
      "Download + Open in CAD on tip",
      "Scrub does not Land",
      "Ready before tryesi Promote",
    ],
  }));
}
