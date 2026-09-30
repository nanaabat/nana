import { describe, expect, it } from "vitest";
import { SCROLL_STORY_BEATS } from "@/lib/landing/scroll-story";
import { storyboardState } from "@/lib/landing/scroll-storyboard";

const total = SCROLL_STORY_BEATS.reduce((s, b) => s + b.weight, 0);

/** Scroll progress at a point inside a beat (t = 0 start, 1 end). */
function at(id: string, t: number) {
  let start = 0;
  for (const beat of SCROLL_STORY_BEATS) {
    if (beat.id === id) return (start + beat.weight * t) / total;
    start += beat.weight;
  }
  throw new Error(`unknown beat ${id}`);
}

const end = (id: string) => storyboardState(at(id, 0.9));

describe("scroll storyboard", () => {
  it("tells the script in order", () => {
    expect(SCROLL_STORY_BEATS.map((b) => b.title)).toEqual([
      "Hi, I’m Doud. Let’s make something.",
      "Open whatever tool you use.",
      "Go ahead. Draw your first line.",
      "Nice. Now turn it into shape.",
      "Keep going. Build out the form.",
      "Add windows. Add some detail.",
      "I’m keeping track of everything.",
      "Changed your mind? Go back.",
      "Yep. Right back to there.",
      "Try something different from here.",
      "Good. Now keep going.",
    ]);
  });

  it("holds the action until the line has faded in", () => {
    for (const id of ["line", "shape", "form", "detail", "back", "different", "forward"]) {
      const before = storyboardState(at(id, 0.05));
      const prev = storyboardState(at(id, 0));
      for (const [key, value] of Object.entries(prev.sketch)) {
        expect(before.sketch[key as keyof typeof prev.sketch], `${id}.${key}`).toBeCloseTo(value, 6);
      }
    }
  });

  it("builds the car one step per line and saves a moment each time", () => {
    expect(end("line").sketch).toMatchObject({ baseline: 1, roof: 0, body: 0 });
    expect(end("line").spindle.stamp).toBe("v01");
    expect(end("shape").sketch).toMatchObject({ roof: 1, body: 0 });
    expect(end("shape").spindle.stamp).toBe("v02");
    expect(end("form").sketch).toMatchObject({ body: 1, glass: 0 });
    expect(end("form").spindle.stamp).toBe("v03");
    expect(end("detail").sketch).toMatchObject({ glass: 1, wheel0: 1, wheel1: 1 });
    expect(end("detail").spindle.stamp).toBe("v04");
  });

  it("sweeps every saved moment while keeping track", () => {
    const mid = storyboardState(at("track", 0.42));
    expect(mid.spindle.flashAt).toBeGreaterThan(0);
    expect(mid.spindle.stamp).toBe("saved");
    expect(mid.sketch.dim).toBeLessThan(1);
    expect(mid.rail.marks.slice(0, 4).every((m) => m.lit === 1)).toBe(true);
    expect(end("track").spindle.stamp).toBe("v04");
    expect(storyboardState(at("back", 0.02)).sketch.dim).toBe(1);
  });

  it("goes back to v02 and keeps what was undone as a ghost", () => {
    const back = end("back");
    expect(back.spindle.stamp).toBe("v02");
    expect(back.spindle.momentRot).toBe(-60);
    expect(back.sketch).toMatchObject({ baseline: 1, roof: 1, body: 0, glass: 0, wheel0: 0, wheel1: 0 });
    expect(back.sketch.ghost).toBeGreaterThan(0.9);
    expect(back.rail.marks[1].here).toBe(1);
    expect(back.rail.marks[3].lit).toBe(1);
    expect(end("there").spindle.stamp).toBe("v02");
  });

  it("undoes newest work first", () => {
    const early = storyboardState(at("back", 0.3)).sketch;
    expect(early.wheel1).toBeLessThan(1);
    expect(early.body).toBe(1);
  });

  it("branches from v02 without touching the kept moments", () => {
    const diff = end("different");
    expect(diff.spindle.branchFrom).toBe(2);
    expect(diff.spindle.branchTo).toBeCloseTo(3, 5);
    expect(diff.spindle.stamp).toBe("v05");
    expect(diff.sketch.branchBody).toBe(1);
    expect(diff.sketch.roofO).toBeLessThan(0.3);
    expect(diff.rail.marks[2].lit).toBe(1);
    expect(diff.rail.marks[4]).toMatchObject({ lit: 1, here: 1 });
  });

  it("moves forward on the branch", () => {
    const fwd = end("forward");
    expect(fwd.spindle.stamp).toBe("v06");
    expect(fwd.spindle.branchTo).toBeCloseTo(4, 5);
    expect(fwd.sketch).toMatchObject({ branchGlass: 1, wheel0: 1, wheel1: 1, branchInk: 1, ghost: 0, roofO: 0 });
    expect(fwd.rail.marks[5]).toMatchObject({ lit: 1, here: 1 });
  });

  it("only shows the pen while a stroke is drawing", () => {
    expect(storyboardState(at("shape", 0.4)).pen).toMatchObject({ target: "roof" });
    expect(storyboardState(at("shape", 0.4)).pen.o).toBeGreaterThan(0);
    expect(storyboardState(at("track", 0.5)).pen.target).toBeNull();
    expect(storyboardState(at("back", 0.5)).pen.target).toBeNull();
  });
});
