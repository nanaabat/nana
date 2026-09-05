import { describe, expect, it } from "vitest";
import {
  absoluteChronicleOgStillUrl,
  indexChronicleFrameByState,
  parseChronicleShareStateId,
  vaultChronicleOgImagePath,
} from "@/lib/chronicle/chronicle-share-landing";

describe("chronicle share landing", () => {
  it("parses query and hash state ids", () => {
    expect(parseChronicleShareStateId("state-1")).toBe("state-1");
    expect(parseChronicleShareStateId("#state-9")).toBe("9");
    expect(parseChronicleShareStateId("  ")).toBeNull();
  });

  it("indexes the shared frame instead of the latest tip", () => {
    const frames = [
      { stateId: "a", oooEventId: "e1" },
      { stateId: "b", oooEventId: "e2" },
      { stateId: "c", oooEventId: "e3" },
    ];
    expect(indexChronicleFrameByState(frames, "b")).toBe(1);
    expect(indexChronicleFrameByState(frames, "e3")).toBe(2);
    expect(indexChronicleFrameByState(frames, "missing")).toBe(2);
    expect(indexChronicleFrameByState(frames, null)).toBe(2);
    expect(indexChronicleFrameByState([], "b")).toBe(0);
  });

  it("builds vault OG paths with optional state", () => {
    expect(
      vaultChronicleOgImagePath({ handle: "nana", slug: "canopy" }),
    ).toBe("/u/nana/canopy/opengraph-image");
    expect(
      vaultChronicleOgImagePath({
        handle: "nana",
        slug: "canopy",
        stateId: "state-1",
      }),
    ).toBe("/u/nana/canopy/opengraph-image?state=state-1");
  });

  it("absolutizes still URLs and skips video", () => {
    expect(absoluteChronicleOgStillUrl("/api/states/a/preview-inline", "https://tryesi.com")).toBe(
      "https://tryesi.com/api/states/a/preview-inline",
    );
    expect(absoluteChronicleOgStillUrl("https://cdn.example/still.jpg", "https://tryesi.com")).toBe(
      "https://cdn.example/still.jpg",
    );
    expect(absoluteChronicleOgStillUrl("/clip.mp4", "https://tryesi.com")).toBeNull();
  });
});
