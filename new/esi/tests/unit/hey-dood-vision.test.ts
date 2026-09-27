import { describe, expect, it } from "vitest";
import {
  extractVisionJson,
  heyDoodVisionAllowed,
  heyDoodVisionPrompt,
  parseHeyDoodVisionLesson,
  parseHeyDoodWorkContext,
} from "@/lib/ooo/hey-dood-vision";

describe("hey dood vision", () => {
  it("carries the OOO memory context into the prompt, trimmed", () => {
    const ctx = parseHeyDoodWorkContext({
      vault_title: "  Microhome  ",
      sheet_name: "plan.ai",
      last_seal: "Roof pitch",
      seal_count: 3,
      moment_count: "7",
      recent_moments: ["Extrude 2 curves", "", "Move 1 object", 1, 2, 3, 4],
    });
    expect(ctx?.vault_title).toBe("Microhome");
    expect(ctx?.moment_count).toBe(7);
    expect(ctx?.recent_moments?.length).toBe(5);
    const prompt = heyDoodVisionPrompt("rhino", "what next", ctx);
    expect(prompt).toContain("Vault: Microhome");
    expect(prompt).toContain("Sheet: plan.ai");
    expect(prompt).toContain("Last Seal: Roof pitch");
    expect(prompt).toContain("You are Doud");
    expect(parseHeyDoodWorkContext({})).toBeNull();
    expect(parseHeyDoodWorkContext("nope")).toBeNull();
    expect(heyDoodVisionPrompt("rhino", "hi", null)).not.toContain("What they are making");
    expect(heyDoodVisionPrompt("rhino", "how do I sketch a curve", null)).toContain("InterpCrv");
    expect(heyDoodVisionPrompt("illustrator", "draw a line", null)).toContain("Pen");
  });

  it("stays off unless the ring or the dev switch allows it", () => {
    expect(heyDoodVisionAllowed({ ringAllowed: false, devSwitch: false })).toBe(false);
    expect(heyDoodVisionAllowed({ ringAllowed: false, devSwitch: true })).toBe(true);
    expect(heyDoodVisionAllowed({ ringAllowed: true, devSwitch: false })).toBe(true);
  });

  it("forces geometry off and clamps the mark", () => {
    const lesson = parseHeyDoodVisionLesson(
      {
        speak: "Look at the pen.",
        steps: ["Left toolbar"],
        mark: { kind: "arrow", nx: 4, ny: -2, label: "Pen" },
        executes_geometry: true,
      },
      "illustrator",
    );
    expect(lesson?.executes_geometry).toBe(false);
    expect(lesson?.host).toBe("illustrator");
    expect(lesson?.mark?.nx).toBe(1);
    expect(lesson?.mark?.ny).toBe(0);
    expect(parseHeyDoodVisionLesson({}, "rhino")).toBeNull();
  });

  it("reads JSON wrapped in extra words", () => {
    const raw = extractVisionJson('Sure\n{"speak":"Type ExtrudeCrv.","steps":[],"executes_geometry":true}');
    const lesson = parseHeyDoodVisionLesson(raw, "rhino");
    expect(lesson?.speak).toContain("ExtrudeCrv");
    expect(lesson?.executes_geometry).toBe(false);
  });
});
