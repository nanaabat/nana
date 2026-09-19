import { describe, expect, it } from "vitest";
import {
  momentSpanLeadingToTip,
  warmManifestScope,
} from "@/lib/media/warm-cache";

describe("warmManifestScope", () => {
  it("keys by kind project branch mode", () => {
    expect(
      warmManifestScope({
        kind: "public-chronicle",
        projectId: "p1",
        branch: "main",
        mode: "moments",
      }),
    ).toBe("public-chronicle:p1:main:moments");
  });
});

describe("momentSpanLeadingToTip", () => {
  const frames = [
    { id: "a", isSealTip: false },
    { id: "b", isSealTip: true },
    { id: "c", isSealTip: false },
    { id: "d", isSealTip: false },
    { id: "e", isSealTip: true },
  ];

  it("returns moments after previous seal through tip inclusive", () => {
    const span = momentSpanLeadingToTip(frames, 4);
    expect(span.map((f) => f.id)).toEqual(["c", "d", "e"]);
  });

  it("starts at zero when no prior seal", () => {
    const span = momentSpanLeadingToTip(frames, 1);
    expect(span.map((f) => f.id)).toEqual(["a", "b"]);
  });

  it("returns empty for bad index", () => {
    expect(momentSpanLeadingToTip(frames, -1)).toEqual([]);
    expect(momentSpanLeadingToTip(frames, 99)).toEqual([]);
  });
});
