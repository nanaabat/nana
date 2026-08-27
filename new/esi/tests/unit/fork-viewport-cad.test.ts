import { describe, expect, it } from "vitest";
import {
  oooViewportStoragePath,
  viewportStoragePathCandidates,
} from "@/lib/db/ooo-viewport-capture";
import { isCasPlaceholderStoragePath } from "@/lib/db/states";

describe("viewportStoragePathCandidates", () => {
  const childId = "child-proj-1111-2222-3333-444455556666";
  const parentId = "parent-proj-aaaa-bbbb-cccc-dddddddddddd";
  const eventId = "rec_viewport_42";

  it("prefers child canonical path first", () => {
    const paths = viewportStoragePathCandidates({
      projectId: childId,
      clientEventId: eventId,
      payloadStoragePath: `${parentId}/ooo-viewports/${eventId}.png`,
      forkParentProjectId: parentId,
    });
    expect(paths[0]).toBe(oooViewportStoragePath(childId, eventId));
    expect(paths).toContain(`${parentId}/ooo-viewports/${eventId}.png`);
    expect(paths).toContain(oooViewportStoragePath(parentId, eventId));
  });

  it("dedupes identical payload and parent canonical paths", () => {
    const payloadPath = oooViewportStoragePath(parentId, eventId);
    const paths = viewportStoragePathCandidates({
      projectId: childId,
      clientEventId: eventId,
      payloadStoragePath: payloadPath,
      forkParentProjectId: parentId,
    });
    expect(paths.filter((p) => p === payloadPath)).toHaveLength(1);
  });

  it("works with payload path only (no fork parent)", () => {
    const payloadPath = `${parentId}/ooo-viewports/${eventId}.png`;
    const paths = viewportStoragePathCandidates({
      projectId: childId,
      clientEventId: eventId,
      payloadStoragePath: payloadPath,
    });
    expect(paths).toEqual([oooViewportStoragePath(childId, eventId), payloadPath]);
  });
});

describe("isCasPlaceholderStoragePath", () => {
  it("detects cas:// placeholders", () => {
    expect(isCasPlaceholderStoragePath("cas://sha256/abc123")).toBe(true);
    expect(isCasPlaceholderStoragePath("user/proj/state/tip.3dm")).toBe(false);
    expect(isCasPlaceholderStoragePath("")).toBe(false);
  });
});
