import { describe, expect, it } from "vitest";
import {
  resolveStudioChronicleFocusProjectId,
  studioChronicleWarmScope,
} from "@/lib/studio/chronicle-focus";

describe("resolveStudioChronicleFocusProjectId", () => {
  const projects = [
    { id: "a", event_count: 0, state_count: 0 },
    { id: "b", event_count: 3, state_count: 0 },
    { id: "c", event_count: 0, state_count: 2 },
  ];

  it("honors an explicit focus when present", () => {
    expect(resolveStudioChronicleFocusProjectId(projects, "c")).toBe("c");
  });

  it("ignores focus that is not in the list", () => {
    expect(resolveStudioChronicleFocusProjectId(projects, "missing")).toBe("b");
  });

  it("picks first vault with events or state history", () => {
    expect(resolveStudioChronicleFocusProjectId(projects, null)).toBe("b");
    expect(
      resolveStudioChronicleFocusProjectId(
        [
          { id: "x", event_count: 0, state_count: 0 },
          { id: "y", event_count: 0, state_count: 1 },
        ],
        undefined,
      ),
    ).toBe("y");
  });

  it("falls back to first project when none have history", () => {
    expect(
      resolveStudioChronicleFocusProjectId(
        [
          { id: "x", event_count: 0, state_count: 0 },
          { id: "y", event_count: 0, state_count: 0 },
        ],
        null,
      ),
    ).toBe("x");
  });

  it("returns null for empty list", () => {
    expect(resolveStudioChronicleFocusProjectId([], "a")).toBeNull();
  });
});

describe("studioChronicleWarmScope", () => {
  it("builds warm key suffix for sessionStorage", () => {
    expect(studioChronicleWarmScope("nana")).toBe("studio-chronicle:nana");
  });
});
