import { describe, expect, it } from "vitest";
import {
  CHECKS_TAB_COPY,
  CRIT_TAB_COPY,
  OFFICE_HOURS_TAB_COPY,
  PINUP_PROGRESS_COPY,
  VAULT_PROCESS_STEPS,
  checkNameLabel,
  isFoldedPinupStatus,
  isOpenPinupStatus,
  normalizeProcessTabAlias,
  summarizePinupChecks,
  vaultProcessStepLabel,
} from "@/lib/projects/vault-process";
import { CRIT_NAME, critHref } from "@/lib/projects/crit";
import { OFFICE_HOURS_NAME, officeHoursHref } from "@/lib/projects/office-hours";
import { normalizeVaultHubTab, vaultHubTabLabel } from "@/lib/projects/vault-hub";

describe("vault process", () => {
  it("orders Seal → Office Hours → Checks → Crit → Fold → Pinup", () => {
    expect(VAULT_PROCESS_STEPS).toEqual(["seal", "office_hours", "checks", "crit", "fold", "pinup"]);
    expect(vaultProcessStepLabel("office_hours")).toBe("Office Hours");
    expect(vaultProcessStepLabel("pinup")).toBe("Pinup");
    expect(CHECKS_TAB_COPY).toMatch(/GOS|pass|pending/i);
    expect(CRIT_TAB_COPY).toMatch(/Crit|Chronicle/i);
    expect(PINUP_PROGRESS_COPY).toMatch(/wall|Folded/i);
    expect(OFFICE_HOURS_TAB_COPY).toMatch(/leave this list|Pinup/i);
  });

  it("maps Office Hours to open sessions; Pinup tab is progress", () => {
    expect(normalizeProcessTabAlias("office_hours")).toBe("office_hours");
    expect(normalizeProcessTabAlias("pull_requests")).toBe("office_hours");
    expect(normalizeProcessTabAlias("progress")).toBe("pinups");
    expect(normalizeVaultHubTab("office_hours")).toBe("office_hours");
    expect(normalizeVaultHubTab("pull_requests")).toBe("office_hours");
    expect(normalizeVaultHubTab("reviews")).toBe("office_hours");
    expect(normalizeVaultHubTab("pinups")).toBe("pinups");
    expect(normalizeVaultHubTab("progress")).toBe("pinups");
    expect(normalizeVaultHubTab("critics")).toBe("crit");
    expect(vaultHubTabLabel("chronicle")).toBe("Chronicle");
    expect(vaultHubTabLabel("sheets")).toBe("Sheets");
    expect(vaultHubTabLabel("pinups")).toBe("Pinup");
    expect(vaultHubTabLabel("checks")).toBe("Checks");
    expect(vaultHubTabLabel("crit")).toBe("Crit");
  });

  it("summarizes Checks and Folded status", () => {
    const s = summarizePinupChecks([
      { check_name: "format_capability_gate", status: "fail", severity: "error", summary: "gate" },
      { check_name: "visual_preview_readiness", status: "pass", severity: "info", summary: "ok" },
    ]);
    expect(s.blocked).toBe(true);
    expect(checkNameLabel("format_capability_gate")).toBe("Format gate");
    expect(isOpenPinupStatus("open")).toBe(true);
    expect(isFoldedPinupStatus("folded")).toBe(true);
  });

  it("deep links Office Hours and Crit", () => {
    expect(OFFICE_HOURS_NAME).toBe("Office Hours");
    expect(officeHoursHref("p1")).toBe("/projects/p1?tab=office_hours");
    expect(CRIT_NAME).toBe("Crit");
    expect(critHref("p1")).toBe("/projects/p1?tab=crit");
  });
});
