import { describe, expect, it } from "vitest";
import { ECHO_HOST_LANES } from "@/lib/echo/host-lanes";
import {
  DOOD_HOST_CHROME,
  DOUD_COLLAB_COPY,
  attachPathGeometry,
  buildSealRows,
  chronicleEventFromRecord,
  classifyIllustratorChange,
  momentsInSpan,
  sanitizeSealName,
} from "@/lib/ooo/dood-host-chrome";

describe("Dood host chrome", () => {
  it("keeps the same verbs on every CAD host", () => {
    expect(DOOD_HOST_CHROME.title).toBe("Doud");
    expect(DOOD_HOST_CHROME.seal).toBe("Seal");
    expect(DOOD_HOST_CHROME.land).toBe("Land");
    expect(DOOD_HOST_CHROME.working).toBe("Working");
    expect(DOOD_HOST_CHROME.options).toBe("Options");
    expect(DOOD_HOST_CHROME.openMoments).toBe("Open");
    expect(DOOD_HOST_CHROME.thisSeal).toBe("This Seal");
    expect(DOOD_HOST_CHROME.installHub).toBe("/dood");
  });

  it("uses one collab copy on every host so revoked and save-first cannot drift", () => {
    expect(DOUD_COLLAB_COPY.revoked).toMatch(/no longer have access/i);
    expect(DOUD_COLLAB_COPY.saveFirst).toMatch(/Save the file/i);
    expect(DOUD_COLLAB_COPY.personalBranch).toMatch(/your branch/i);
  });

  it("builds Seals plus Working newest-first", () => {
    const rows = buildSealRows(
      [
        { recordId: "rec_a", name: "Massing", sealedAt: "2026-09-04T10:00:00Z" },
        { recordId: "rec_b", name: "Diagram", sealedAt: "2026-09-04T11:00:00Z" },
      ],
      "rec_tip",
    );
    expect(rows.map((r) => r.kind)).toEqual(["working", "seal", "seal"]);
    expect(rows[0].name).toBe("Working");
    expect(rows[1].name).toBe("Diagram");
    expect(rows[2].name).toBe("Massing");
  });

  it("drills a Seal into the moments that led to it", () => {
    const entries = [
      { record_id: "g", label: "Project genesis" },
      { record_id: "m1", label: "Create: Rectangle" },
      { record_id: "m2", label: "Move: Rectangle" },
      { record_id: "s1", label: "Create: Circle" },
      { record_id: "m3", label: "Reshape: Circle" },
    ];
    const seals = [
      { recordId: "m2", name: "Massing", sealedAt: "2026-09-04T10:00:00Z" },
      { recordId: "m3", name: "Diagram", sealedAt: "2026-09-04T11:00:00Z" },
    ];
    expect(momentsInSpan(entries, seals, "m2").map((e) => e.record_id)).toEqual([
      "g",
      "m1",
      "m2",
    ]);
    expect(momentsInSpan(entries, seals, "m3").map((e) => e.record_id)).toEqual([
      "s1",
      "m3",
    ]);
  });

  it("attaches stored path geometry onto Land assignments", () => {
    const assigned = attachPathGeometry(
      [{ uuid: "u1", matrix: [1, 0, 0, 1, 0, 0] }],
      { u1: { closed: true, points: [{ anchor: [0, 0] }] } },
    );
    expect(assigned[0].geometry).toEqual({ closed: true, points: [{ anchor: [0, 0] }] });
  });

  it("classifies reshape as geometry, not pose-only", () => {
    expect(classifyIllustratorChange({ moves: 0, creates: 0, removed: 0, reshapes: 1 })).toEqual({
      change_classes: ["RESHAPED"],
      channels: ["geometry"],
    });
  });

  it("stamps Illustrator chronicle events with source_tool", () => {
    const ev = chronicleEventFromRecord({
      recordId: "rec_1",
      label: "Reshape: Path",
      timestamp: "2026-09-04T12:00:00Z",
      changeClasses: ["RESHAPED"],
      channels: ["geometry"],
    });
    expect(ev.source_tool).toBe("illustrator");
    expect(ev.payload.host_tool).toBe("illustrator");
    expect(ev.change_unit_label).toBe("Reshape: Path");
    expect(ev.branch_name).toBe("main");
    const collab = chronicleEventFromRecord({
      recordId: "rec_2",
      label: "Move: Path",
      timestamp: "2026-09-04T12:01:00Z",
      hostTool: "illustrator",
      branchName: "@alex",
      actorLabel: "alex",
      timelineId: "tl_collab_aaaaaaaa",
    });
    expect(collab.branch_name).toBe("@alex");
    expect(collab.payload.actor_label).toBe("alex");
    expect(collab.payload.branch_kind).toBe("branch");
  });

  it("rejects empty Seal names", () => {
    expect(sanitizeSealName("  ")).toBeNull();
    expect(sanitizeSealName("Massing diagram")).toBe("Massing diagram");
  });

  it("lists Illustrator as CEP Dood, not UXP Echo", () => {
    const lane = ECHO_HOST_LANES.find((h) => h.tool === "illustrator");
    expect(lane?.setupLive).toBe(true);
    expect(lane?.platformHint).toContain("CEP");
    expect(lane?.connectHint).toContain("Doud");
    expect(lane?.connectHint).not.toContain("OOO History");
  });
});
