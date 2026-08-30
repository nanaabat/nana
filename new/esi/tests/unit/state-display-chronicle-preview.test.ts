import { describe, expect, it } from "vitest";
import {
  hasChroniclePreviewStorage,
  inferChroniclePreviewMime,
  pickChroniclePreviewFile,
  sniffChroniclePreviewMime,
} from "@/lib/utils/state-display";

describe("chronicle preview file picking", () => {
  it("infers image mime from preview filename when type column is empty", () => {
    expect(
      inferChroniclePreviewMime({
        artifact_role: "preview",
        storage_path: "projects/p/states/s/preview.png",
        mime_type: "",
        original_filename: "viewport.png",
      }),
    ).toBe("image/png");
  });

  it("picks preview role with resolved CAS storage path", () => {
    const file = pickChroniclePreviewFile([
      {
        artifact_role: "preview",
        storage_path: "cas://obj-1",
        resolved_storage_path: "users/u/projects/p/preview.png",
        mime_type: "image/png",
        original_filename: "preview.png",
      },
      {
        artifact_role: "primary",
        storage_path: "users/u/projects/p/tip.3dm",
        mime_type: "application/octet-stream",
        original_filename: "tip.3dm",
      },
    ]);
    expect(file?.artifact_role).toBe("preview");
    expect(hasChroniclePreviewStorage(file!)).toBe(true);
  });

  it("ignores cas placeholder without resolved path", () => {
    expect(
      pickChroniclePreviewFile([
        {
          artifact_role: "preview",
          storage_path: "cas://obj-1",
          mime_type: "image/png",
          original_filename: "preview.png",
        },
      ]),
    ).toBeNull();
  });

  it("picks other-role view tile artifacts", () => {
    const file = pickChroniclePreviewFile([
      {
        artifact_role: "other",
        storage_path: "projects/p/view-iso.png",
        mime_type: "",
        original_filename: "view-iso.png",
      },
    ]);
    expect(file?.original_filename).toBe("view-iso.png");
  });

  it("rejects preview role without image mime or image filename", () => {
    expect(
      pickChroniclePreviewFile([
        {
          artifact_role: "preview",
          storage_path: "projects/p/states/s/doc.indd",
          mime_type: "",
          original_filename: "plimpton (2).indd",
        },
      ]),
    ).toBeNull();
  });

  it("sniffs png magic bytes", () => {
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
    expect(sniffChroniclePreviewMime(png)).toBe("image/png");
  });
});
