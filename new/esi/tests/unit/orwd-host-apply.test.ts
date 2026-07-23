import { describe, expect, it } from "vitest";
import { planOrwdHostApply, normalizeOrwdApplyAs } from "@/lib/ooo/orwd-host-apply";
import { buildOrwdSuggestionsFromChronicle } from "@/lib/ooo/orwd-suggest";
import type { PublicChronicleFrame } from "@/lib/db/public-chronicle";

function frame(
  id: string,
  label: string,
  tool: string,
  extra?: Partial<PublicChronicleFrame>,
): PublicChronicleFrame {
  return {
    stateId: id,
    label,
    previewUrl: null,
    previewKind: "none",
    createdAt: "2026-01-01T00:00:00Z",
    index: 1,
    tool,
    ...extra,
  };
}

describe("orwd-host-apply", () => {
  it("defaults unknown apply_as to explore_rebuild", () => {
    expect(normalizeOrwdApplyAs(undefined)).toBe("explore_rebuild");
    expect(normalizeOrwdApplyAs("nope")).toBe("explore_rebuild");
  });

  it("plans explore + land on main for explore_rebuild", () => {
    const plan = planOrwdHostApply({
      applyAs: "explore_rebuild",
      evidenceRecordIds: ["rec-a"],
      onMainTimeline: true,
    });
    expect(plan.openExplore).toBe(true);
    expect(plan.landRecordId).toBe("rec-a");
    expect(plan.landPreviewOnly).toBe(false);
  });

  it("skips openExplore when already on explore", () => {
    const plan = planOrwdHostApply({
      applyAs: "explore_rebuild",
      evidenceRecordIds: ["rec-a"],
      onMainTimeline: false,
    });
    expect(plan.openExplore).toBe(false);
    expect(plan.landRecordId).toBe("rec-a");
  });

  it("maps structural ids to explore_only / brief", () => {
    expect(
      planOrwdHostApply({
        candidateId: "structural-new-explore",
        onMainTimeline: true,
      }).applyAs,
    ).toBe("explore_only");
    expect(
      planOrwdHostApply({
        candidateId: "structural-set-brief",
        onMainTimeline: true,
      }).captureBrief,
    ).toBe(true);
  });
  it("marks landable candidates geometry_ready", () => {
    const plan = planOrwdHostApply({
      applyAs: "explore_rebuild",
      evidenceRecordIds: ["rec-a"],
      onMainTimeline: true,
    });
    expect(plan.geometryReady).toBe(true);
    expect(plan.canAccept).toBe(true);
  });

  it("blocks accept when no evidence", () => {
    const plan = planOrwdHostApply({
      applyAs: "explore_rebuild",
      evidenceRecordIds: [],
      onMainTimeline: true,
    });
    expect(plan.geometryReady).toBe(false);
    expect(plan.canAccept).toBe(false);
  });

  it("plans author_preview as viewport draw (no Core Land)", () => {
    const plan = planOrwdHostApply({
      candidateId: "structural-author-massing",
      applyAs: "author_preview",
      onMainTimeline: true,
    });
    expect(plan.applyAs).toBe("author_preview");
    expect(plan.authorPreview).toBe(true);
    expect(plan.landRecordId).toBeNull();
    expect(plan.openExplore).toBe(true);
    expect(plan.geometryReady).toBe(true);
    expect(plan.canAccept).toBe(true);
  });
});

describe("orwd-suggest multi-host", () => {
  it("filters candidates by ToolRef (revit vs rhino)", () => {
    const frames = [
      frame("r1", "Move wall", "revit", {
        changeClasses: ["MOVED"],
        channels: ["spatial"],
      }),
      frame("r2", "Extrude", "rhino", {
        changeClasses: ["CREATED"],
        channels: ["geometry"],
      }),
      frame("r3", "Move wall", "revit", {
        changeClasses: ["MOVED"],
        channels: ["spatial"],
      }),
      frame("r4", "Align", "revit", {
        changeClasses: ["MOVED"],
        channels: ["spatial"],
      }),
    ];
    const revit = buildOrwdSuggestionsFromChronicle("p", frames, {
      hostTool: "revit",
      max: 8,
    });
    expect(revit.host_tool).toBe("revit");
    expect(revit.candidates.every((c) => c.apply_as)).toBeTruthy();
    for (const c of revit.candidates) {
      if (c.tool) expect(c.tool).toBe("revit");
    }
  });

  it("cold-start structural rows carry apply_as and geometry_ready", () => {
    const res = buildOrwdSuggestionsFromChronicle("p", [], { hostTool: "illustrator" });
    const neu = res.candidates.find((c) => c.id === "structural-new-explore");
    const brief = res.candidates.find((c) => c.id === "structural-set-brief");
    expect(neu?.apply_as).toBe("explore_only");
    expect(neu?.geometry_ready).toBe(false);
    expect(brief?.apply_as).toBe("brief");
    expect(brief?.geometry_ready).toBe(false);
  });
});
