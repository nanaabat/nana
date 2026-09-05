import { describe, expect, it } from "vitest";
import {
  oooStudioViewportStoragePath,
  oooViewportStoragePath,
  sanitizeViewportClientEventId,
  viewportClientEventIdMatchesStorage,
  viewportStudioPreviewApiUrl,
} from "@/lib/db/ooo-viewport-capture";

describe("sanitizeViewportClientEventId", () => {
  it("matches storage path generation", () => {
    const raw = "rec:abc/123?x";
    expect(sanitizeViewportClientEventId(raw)).toBe("rec-abc-123-x");
    expect(oooViewportStoragePath("proj-1", raw)).toBe(
      "proj-1/ooo-viewports/rec-abc-123-x.png",
    );
    expect(oooStudioViewportStoragePath("proj-1", raw)).toBe(
      "proj-1/ooo-viewports/rec-abc-123-x.studio.png",
    );
    expect(viewportStudioPreviewApiUrl("proj-1", raw)).toContain("role=studio");
  });
});

describe("viewportClientEventIdMatchesStorage", () => {
  it("matches raw and sanitized ids from storage listing", () => {
    const stored = new Set(["rec-abc-123-x"]);
    expect(viewportClientEventIdMatchesStorage(stored, "rec:abc/123?x")).toBe(true);
    expect(viewportClientEventIdMatchesStorage(stored, "rec-abc-123-x")).toBe(true);
    expect(viewportClientEventIdMatchesStorage(stored, "missing")).toBe(false);
  });
});
