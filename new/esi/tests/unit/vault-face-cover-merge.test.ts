import { describe, expect, it } from "vitest";
import {
  mergeProjectCovers,
  stripCoverCacheBust,
} from "@/components/projects/ProjectsPageClient";
import type { ProjectWithMeta } from "@/types/project";

function vault(partial: Partial<ProjectWithMeta> & Pick<ProjectWithMeta, "id">): ProjectWithMeta {
  return {
    owner_id: "u1",
    title: "Vault",
    description: null,
    visibility: "public",
    created_at: "2026-09-06T00:00:00.000Z",
    updated_at: "2026-09-06T00:00:00.000Z",
    slug: "vault",
    owner_slug: "turkson",
    license: null,
    readme: null,
    template_key: null,
    ...partial,
  };
}

describe("vault face cover merge", () => {
  it("strips client cache-bust query params", () => {
    expect(stripCoverCacheBust("/api/projects/x/viewcard/preview?v=123")).toBe(
      "/api/projects/x/viewcard/preview",
    );
    expect(stripCoverCacheBust("/api/projects/x/viewcard/preview")).toBe(
      "/api/projects/x/viewcard/preview",
    );
  });

  it("keeps local manual cover when quiet refresh returns empty cover", () => {
    const previous = [
      vault({
        id: "p1",
        cover_preview_url: "/api/projects/p1/viewcard/preview",
        cover_record_id: "manual",
        cover_media_kind: "image",
      }),
    ];
    const incoming = [vault({ id: "p1", cover_preview_url: null, cover_record_id: null })];
    const merged = mergeProjectCovers(incoming, previous);
    expect(merged[0]?.cover_preview_url).toBe("/api/projects/p1/viewcard/preview");
    expect(merged[0]?.cover_record_id).toBe("manual");
    expect(merged[0]?.cover_media_kind).toBe("image");
  });

  it("prefers server cover when present", () => {
    const previous = [
      vault({
        id: "p1",
        cover_preview_url: "/api/projects/p1/viewcard/preview?v=9",
        cover_record_id: "manual",
        cover_media_kind: "image",
      }),
    ];
    const incoming = [
      vault({
        id: "p1",
        cover_preview_url: "/api/projects/p1/viewcard/preview",
        cover_record_id: "manual",
        cover_media_kind: "video",
      }),
    ];
    const merged = mergeProjectCovers(incoming, previous);
    expect(merged[0]?.cover_preview_url).toBe("/api/projects/p1/viewcard/preview");
    expect(merged[0]?.cover_media_kind).toBe("video");
  });
});
