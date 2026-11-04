import { describe, expect, it } from "vitest";
import { DOUD_MODEL_DISPLAY, DOUD_MODEL_WORLD_CARDS } from "@/lib/doud/model-display";
import { TAKE_BACK_YOUR_TIME_LABEL } from "@/lib/nav/marketing-signup";

describe("Doud characteristics page", () => {
  it("names the nav label Take Your Time Back", () => {
    expect(TAKE_BACK_YOUR_TIME_LABEL).toBe("Take Your Time Back");
  });

  it("speaks as characteristics of Doud, using display names", () => {
    expect(DOUD_MODEL_WORLD_CARDS.map((card) => DOUD_MODEL_DISPLAY[card.slug])).toEqual([
      "Rewind",
      "Fast Forward",
      "Collaborate",
      "Preserve",
    ]);
    expect(DOUD_MODEL_WORLD_CARDS.map((card) => card.blurb)).toEqual([
      "Doud rewinds meaningful saves into moments, and returns you to a point you can keep.",
      "Doud fast-forwards from the present, and builds the next step from work you already have.",
      "Doud collaborates on the same file, and keeps the team live on one vault.",
      "Doud preserves the design across CAD tools, and holds every handoff on one timeline.",
    ]);
  });
});
