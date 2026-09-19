import { describe, expect, it } from "vitest";
import {
  oooStudioViewportStoragePath,
  oooViewportStoragePath,
  sanitizeViewportClientEventId,
  viewportClientEventIdMatchesStorage,
  viewportStoragePathCandidates,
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

describe("viewportStoragePathCandidates", () => {
  it("prefers studio path when role is studio", () => {
    const paths = viewportStoragePathCandidates({
      projectId: "child",
      clientEventId: "seal-1",
      payloadStoragePath: "child/ooo-viewports/seal-1.studio.png",
      forkParentProjectId: "parent",
      role: "studio",
    });
    expect(paths[0]).toBe("child/ooo-viewports/seal-1.studio.png");
    expect(paths).toContain("parent/ooo-viewports/seal-1.studio.png");
    expect(paths.every((p) => !p.endsWith(".png") || p.endsWith(".studio.png"))).toBe(true);
  });

  it("uses witness path by default", () => {
    const paths = viewportStoragePathCandidates({
      projectId: "child",
      clientEventId: "mom-1",
      role: "witness",
    });
    expect(paths[0]).toBe("child/ooo-viewports/mom-1.png");
    expect(paths.some((p) => p.endsWith(".studio.png"))).toBe(false);
  });

  it("keeps s3m payload paths for AWS captures", () => {
    const paths = viewportStoragePathCandidates({
      projectId: "proj",
      clientEventId: "mom-2",
      payloadStoragePath: "s3m:state-files/proj/ooo-viewports/mom-2.png",
      role: "witness",
    });
    expect(paths).toContain("s3m:state-files/proj/ooo-viewports/mom-2.png");
    expect(paths[0]).toBe("proj/ooo-viewports/mom-2.png");
  });
});
