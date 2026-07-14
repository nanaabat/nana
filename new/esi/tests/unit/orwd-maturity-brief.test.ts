import { describe, expect, it } from "vitest";
import { buildOrwdDesignBrief } from "@/lib/ooo/orwd-brief";
import { detectOrwdMaturity, onboardingHintForMaturity } from "@/lib/ooo/orwd-maturity";
import { resolveOrwdHelpMode } from "@/lib/ooo/orwd-help-mode";
import { buildOrwdSuggestionsFromChronicle } from "@/lib/ooo/orwd-suggest";
import { normalizeScopeTag, scopeTagsFromPayload } from "@/lib/ooo/scope-payload";
import type { PublicChronicleFrame } from "@/lib/db/public-chronicle";

function frame(id: string, label: string, extra?: Partial<PublicChronicleFrame>): PublicChronicleFrame {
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

describe("orwd-maturity", () => {
  it("classifies cold start honestly", () => {
    expect(detectOrwdMaturity(0).learning_phase).toBe("blank");
    expect(detectOrwdMaturity(2).learning_phase).toBe("warming");
    expect(detectOrwdMaturity(5).learning_phase).toBe("observing");
    expect(detectOrwdMaturity(15).learning_phase).toBe("learning");
    expect(detectOrwdMaturity(40).learning_phase).toBe("personal");
  });

  it("provides onboarding hints per phase", () => {
    expect(onboardingHintForMaturity(detectOrwdMaturity(0))).toMatch(/listening/i);
  });
});

describe("scope-payload", () => {
  it("normalizes layer names to scope tags", () => {
    expect(normalizeScopeTag("Door_L")).toBe("door_l");
    expect(scopeTagsFromPayload({ affected_layers: ["Door_L", "Body"] })).toEqual([
      "door_l",
      "body",
    ]);
  });
});

describe("orwd-help-mode", () => {
  it("routes rhino to 3d and illustrator to 2d", () => {
    expect(resolveOrwdHelpMode({ hostTool: "rhino", laneKey: "model" })).toBe("3d");
    expect(resolveOrwdHelpMode({ hostTool: "illustrator", laneKey: "drawings" })).toBe("2d");
    expect(
      resolveOrwdHelpMode({ hostTool: "rhino", laneKey: "model", hasReferenceArtifacts: true }),
    ).toBe("mixed");
  });
});

describe("orwd-suggest cold start", () => {
  it("returns structural candidates when history is empty", () => {
    const res = buildOrwdSuggestionsFromChronicle("proj-cold", [], { hostTool: "rhino" });
    expect(res.learning_phase).toBe("blank");
    expect(res.learning_lane).toBe("structural");
    expect(res.candidates.some((c) => c.source === "structural")).toBe(true);
    expect(res.candidates.every((c) => c.preview_only)).toBe(true);
  });

  it("builds brief with scope tags from frames", () => {
    const frames = [
      frame("r1", "Move", { scopeTags: ["door_l"] }),
      frame("r2", "Fillet", { scopeTags: ["door_l"] }),
    ];
    const brief = buildOrwdDesignBrief("p", frames, { storedIntent: "coupe door" });
    expect(brief.intent_text).toBe("coupe door");
    expect(brief.scope_tags).toContain("door_l");
  });

  it("filters suggest by scope when requested", () => {
    const frames = [
      frame("r1", "Move", { scopeTags: ["wheel"], changeClasses: ["MOVED"], channels: ["spatial"] }),
      frame("r2", "Extrude", { scopeTags: ["door_l"], changeClasses: ["CREATED"], channels: ["geometry"] }),
      frame("r3", "Move", { scopeTags: ["door_l"], changeClasses: ["MOVED"], channels: ["spatial"] }),
      frame("r4", "Extrude", { scopeTags: ["door_l"], changeClasses: ["CREATED"], channels: ["geometry"] }),
    ];
    const res = buildOrwdSuggestionsFromChronicle("p", frames, {
      hostTool: "rhino",
      scope: "door_l",
      max: 5,
    });
    expect(res.active_scope).toBe("door_l");
    expect(res.history_count).toBe(4);
  });
});
