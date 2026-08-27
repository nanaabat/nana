import { describe, expect, it } from "vitest";
import {
  II1_SHARE_EXPORT_MAX_FRAMES,
  sampleExportFrames,
} from "@/lib/media/ii1-share-export";

describe("sampleExportFrames", () => {
  it("keeps short lists intact", () => {
    const frames = ["a", "b", "c"];
    expect(sampleExportFrames(frames, 24)).toEqual(frames);
  });

  it("samples evenly including first and last", () => {
    const frames = Array.from({ length: 52 }, (_, i) => `f${i}`);
    const sampled = sampleExportFrames(frames, II1_SHARE_EXPORT_MAX_FRAMES);
    expect(sampled).toHaveLength(II1_SHARE_EXPORT_MAX_FRAMES);
    expect(sampled[0]).toBe("f0");
    expect(sampled[sampled.length - 1]).toBe("f51");
  });
});
