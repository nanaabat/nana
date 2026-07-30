import { describe, expect, it } from "vitest";
import type { PublicChronicleFrame } from "@/lib/db/public-chronicle";
import { buildOrwdSuggestionsFromChronicle } from "@/lib/ooo/orwd-suggest";
import {
  predictOrwdCadNextActions,
  predictOrwdNextActions,
  trainOrwdCadPatternModel,
  trainOrwdVaultPatternModel,
} from "@/lib/ooo/orwd-pattern-train";
import { cadTokenFromFrame, parseCadToken } from "@/lib/ooo/orwd-pattern-tokens";

function frame(
  id: string,
  label: string,
  extra?: Partial<PublicChronicleFrame>,
): PublicChronicleFrame {
  return {
    stateId: id,
    label,
    previewUrl: null,
    previewKind: "none",
    createdAt: "2026-01-01T00:00:00Z",
    index: 1,
    tool: "rhino",
    ...extra,
  };
}

describe("orwd-pattern-train v0 bigram", () => {
  it("learns move → extrude from chronicle order", () => {
    const frames = [
      frame("r1", "Move (2 objects): block"),
      frame("r2", "ExtrudeCrv (1 object): solid"),
      frame("r3", "Move (1 object): solid"),
      frame("r4", "ExtrudeCrv (1 object): solid"),
    ];
    const model = trainOrwdVaultPatternModel("proj-1", frames);
    expect(model).not.toBeNull();
    const preds = predictOrwdNextActions(model!, "move", 2);
    expect(preds[0]?.next_token).toBe("extrudecrv");
    expect(preds[0]?.evidence_record_ids).toContain("r2");
  });

  it("returns null when history too short", () => {
    expect(trainOrwdVaultPatternModel("p", [frame("a", "Move")])).toBeNull();
  });
});

describe("orwd-pattern-train v1 change-summary CAD", () => {
  it("learns rhino:MOVED:spatial → rhino:CREATED:geometry", () => {
    const frames = [
      frame("r1", "Move", {
        changeClasses: ["MOVED"],
        channels: ["spatial"],
      }),
      frame("r2", "Extrude", {
        changeClasses: ["CREATED"],
        channels: ["geometry", "spatial"],
      }),
      frame("r3", "Move", {
        changeClasses: ["MOVED"],
        channels: ["spatial"],
      }),
      frame("r4", "Extrude", {
        changeClasses: ["CREATED"],
        channels: ["geometry"],
      }),
    ];
    expect(cadTokenFromFrame(frames[0])).toBe("rhino:MOVED:spatial");
    const model = trainOrwdCadPatternModel("proj-cad", frames);
    expect(model).not.toBeNull();
    const preds = predictOrwdCadNextActions(model!, "rhino:MOVED:spatial", 2);
    expect(preds[0]?.proposed_change_class).toBe("CREATED");
    expect(preds[0]?.tool).toBe("rhino");
    expect(preds[0]?.channels).toContain("geometry");
    expect(preds[0]?.evidence_record_ids).toContain("r2");
  });

  it("keeps illustrator tokens host-agnostic", () => {
    const frames = [
      frame("i1", "Move", {
        tool: "illustrator",
        changeClasses: ["MOVED"],
        channels: ["spatial"],
      }),
      frame("i2", "Path", {
        tool: "illustrator",
        changeClasses: ["CREATED"],
        channels: ["geometry"],
      }),
      frame("i3", "Move", {
        tool: "illustrator",
        changeClasses: ["MOVED"],
        channels: ["spatial"],
      }),
      frame("i4", "Path", {
        tool: "illustrator",
        changeClasses: ["CREATED"],
        channels: ["geometry"],
      }),
    ];
    const model = trainOrwdCadPatternModel("proj-2d", frames);
    expect(model).not.toBeNull();
    const preds = predictOrwdCadNextActions(model!, "illustrator:MOVED:spatial", 1, "illustrator");
    expect(preds[0]?.tool).toBe("illustrator");
    expect(parseCadToken(preds[0]!.next_token)?.changeClass).toBe("CREATED");
  });
});

describe("orwd-suggest CAD payload", () => {
  it("returns structured CAD candidates with evidence", () => {
    const frames = [
      frame("r1", "Move", { changeClasses: ["MOVED"], channels: ["spatial"] }),
      frame("r2", "Extrude", { changeClasses: ["CREATED"], channels: ["geometry"] }),
      frame("r3", "Move", { changeClasses: ["MOVED"], channels: ["spatial"] }),
      frame("r4", "Extrude", { changeClasses: ["CREATED"], channels: ["geometry"] }),
    ];
    const res = buildOrwdSuggestionsFromChronicle("proj-1", frames, {
      hostTool: "rhino",
      max: 5,
    });
    expect(res.history_count).toBe(4);
    expect(res.candidates.length).toBeGreaterThan(0);
    expect(res.candidates.every((c) => c.preview_only)).toBe(true);
    expect(res.learning_phase).toBeDefined();
    const learned = res.candidates.find((c) => c.source === "learned" && c.proposed_change_class);
    expect(learned?.evidence_record_ids.length).toBeGreaterThan(0);
    expect(learned?.tool).toBe("rhino");
    expect(res.learning_lane).toBe("change-summary-v1");
  });
});
