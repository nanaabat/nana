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
      geometry_note: " On the canvas: 4 curves. Selected: 1 open curve. The selection spans 12 by 4 by 0. ",
      doing: " Since Roof pitch: Extrude 2 curves. The stroke is an open idea on that work. ",
    });
    expect(ctx?.vault_title).toBe("Microhome");
    expect(ctx?.moment_count).toBe(7);
    expect(ctx?.recent_moments?.length).toBe(6);
    const prompt = heyDoodVisionPrompt("rhino", "what next", ctx);
    expect(prompt).toContain("Vault: Microhome");
    expect(prompt).toContain("Sheet: plan.ai");
    expect(prompt).toContain("Last Seal: Roof pitch");
    expect(prompt).toContain("You are Doud");
    expect(prompt).toContain("Geometry: On the canvas: 4 curves");
    expect(prompt).toContain("the form they are pointing at");
    expect(prompt).toContain("Since last Seal: Extrude 2 curves");
    expect(prompt).toContain("what they may be doing");
    expect(prompt).toContain("job to stuck");
    expect(ctx?.doing).toContain("open idea");
    expect(parseHeyDoodWorkContext({})).toBeNull();
    expect(parseHeyDoodWorkContext({ geometry_note: "  On the canvas: 4 curves.  " })?.geometry_note).toBe(
      "On the canvas: 4 curves.",
    );
    expect(parseHeyDoodWorkContext("nope")).toBeNull();
    expect(heyDoodVisionPrompt("rhino", "hi", null)).not.toContain("What they are making");
    expect(heyDoodVisionPrompt("rhino", "how do I sketch a curve", null)).toContain("InterpCrv");
    expect(heyDoodVisionPrompt("rhino", "what if we lift this side", null)).toContain("suggest.stroke");
    expect(heyDoodVisionPrompt("illustrator", "draw a line", null)).toContain("Pen");
    const withHowTo = parseHeyDoodWorkContext({
      howto: "  Last how-to: ExtrudeCrv, they asked again  ",
      geometry_note: "On the canvas: 4 curves.",
    });
    expect(withHowTo?.howto).toBe("Last how-to: ExtrudeCrv, they asked again");
    expect(withHowTo?.geometry_note).toBe("On the canvas: 4 curves.");
    const howPrompt = heyDoodVisionPrompt("rhino", "again", withHowTo ?? null);
    expect(howPrompt).toContain("Last how-to: ExtrudeCrv, they asked again");
    expect(howPrompt).toContain("one current step");
    expect(howPrompt).toContain("If they said wrong, repeat the same step.");
    const longHowTo = parseHeyDoodWorkContext({ howto: "Last how-to: " + "x".repeat(200) });
    expect(longHowTo?.howto?.length).toBeLessThanOrEqual(120);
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
    expect(lesson?.suggest).toBeNull();
    expect(parseHeyDoodVisionLesson({}, "rhino")).toBeNull();
    const piled = parseHeyDoodVisionLesson(
      {
        speak: "Click the command line.",
        steps: ["Click the command line.", "Type ExtrudeCrv.", "Select the curve."],
        mark: { kind: "arrow", nx: 0.5, ny: 0.9, label: "Command line" },
        executes_geometry: true,
      },
      "rhino",
    );
    expect(piled?.steps).toEqual(["Click the command line."]);
    expect(piled?.next).toBe("Type ExtrudeCrv.");
    expect(piled?.executes_geometry).toBe(false);
  });

  it("keeps a suggestion stroke as chrome and drops a dot", () => {
    const lesson = parseHeyDoodVisionLesson(
      {
        speak: "What if we lift this side?",
        steps: ["Your sketch stays. Draw the curve if you want it."],
        suggest: {
          label: "Lift this side",
          stroke: [
            [0.2, 0.6],
            { nx: 1.4, ny: -0.2 },
            [0.8, 0.35],
          ],
        },
        executes_geometry: true,
      },
      "rhino",
    );
    expect(lesson?.executes_geometry).toBe(false);
    expect(lesson?.suggest?.label).toBe("Lift this side");
    expect(lesson?.suggest?.stroke).toEqual([
      { nx: 0.2, ny: 0.6 },
      { nx: 1, ny: 0 },
      { nx: 0.8, ny: 0.35 },
    ]);
    expect(
      parseHeyDoodVisionLesson(
        { speak: "No shape.", suggest: { stroke: [[0.5, 0.5]] } },
        "rhino",
      )?.suggest,
    ).toBeNull();
  });

  it("reads JSON wrapped in extra words", () => {
    const raw = extractVisionJson('Sure\n{"speak":"Type ExtrudeCrv.","steps":[],"executes_geometry":true}');
    const lesson = parseHeyDoodVisionLesson(raw, "rhino");
    expect(lesson?.speak).toContain("ExtrudeCrv");
    expect(lesson?.executes_geometry).toBe(false);
  });
});
