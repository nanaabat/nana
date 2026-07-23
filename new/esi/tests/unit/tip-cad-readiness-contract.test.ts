import { describe, expect, it } from "vitest";
import { tipCadBlockedMessage, type TipCadReadiness } from "@/lib/ooo/tip-cad-pointer";

/** Mirrors Desk + web: once tip_ready, Download and Open both use tip_state_id. */
function deskOpenExactGate(readiness: TipCadReadiness, canDownload: boolean): {
  downloadOk: boolean;
  openOk: boolean;
  stateId: string | null;
} {
  const tipReady = readiness.tip_ready && Boolean(readiness.tip_state_id);
  const downloadOk = canDownload || tipReady;
  return {
    downloadOk,
    openOk: downloadOk,
    stateId: readiness.tip_state_id,
  };
}

describe("tip CAD readiness contract (web + Desk)", () => {
  it("unlocks Download and Open from the same tip_state_id", () => {
    const readiness: TipCadReadiness = {
      tip_ready: true,
      project_id: "p1",
      ooo_vault_id: "proj_01TESTVAULT",
      tip_state_id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
      tip_filename: "house.3dm",
      tip_sha256: "b".repeat(64),
      tip_byte_size: 1200,
      tip_updated_at: new Date().toISOString(),
      reason: "ready",
    };
    const gate = deskOpenExactGate(readiness, false);
    expect(gate.downloadOk).toBe(true);
    expect(gate.openOk).toBe(true);
    expect(gate.stateId).toBe(readiness.tip_state_id);
  });

  it("keeps both blocked when tip missing", () => {
    const readiness: TipCadReadiness = {
      tip_ready: false,
      project_id: "p1",
      ooo_vault_id: null,
      tip_state_id: null,
      tip_filename: null,
      tip_sha256: null,
      tip_byte_size: null,
      tip_updated_at: null,
      reason: "no_tip_on_project",
    };
    const gate = deskOpenExactGate(readiness, false);
    expect(gate.downloadOk).toBe(false);
    expect(gate.openOk).toBe(false);
    expect(tipCadBlockedMessage("Rhino", readiness.reason)).toContain("1.5.93");
  });
});
