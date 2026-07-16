import { describe, expect, it } from "vitest";
import {
  assembleGosChunks,
  gosUploadBytesNeeded,
  planGosChunks,
  validateGosChunkCoverage,
} from "@/lib/gos/chunk";
import { normalizeGosSheetKey, extensionFromFilename } from "@/lib/gos/sheet-key";
import { buildGosSheetManifest } from "@/lib/gos/moment-store";
import { GOS_WHOLE_FILE_THRESHOLD_BYTES } from "@/lib/gos/types";

describe("GOS chunk planning", () => {
  it("seals small sheets as a single whole piece", () => {
    const plan = planGosChunks(10 * 1024 * 1024);
    expect(plan.chunk_size).toBeNull();
    expect(plan.chunks).toHaveLength(1);
    expect(plan.chunks[0].kind).toBe("sheet_whole");
    expect(plan.chunks[0].length).toBe(10 * 1024 * 1024);
  });

  it("splits heavy CAD sheets into fixed chunks", () => {
    const size = GOS_WHOLE_FILE_THRESHOLD_BYTES + 1;
    const plan = planGosChunks(size, { chunkBytes: 4 * 1024 * 1024 });
    expect(plan.chunk_size).toBe(4 * 1024 * 1024);
    expect(plan.chunks.length).toBeGreaterThan(1);
    expect(plan.chunks.every((c) => c.kind === "sheet_chunk")).toBe(true);
    const sum = plan.chunks.reduce((a, c) => a + c.length, 0);
    expect(sum).toBe(size);
  });

  it("computes upload bytes only for missing hashes", () => {
    const needed = gosUploadBytesNeeded(
      [
        { blob_hash: "aa", byte_size: 100 },
        { blob_hash: "bb", byte_size: 200 },
      ],
      new Set(["aa"])
    );
    expect(needed).toBe(200);
  });

  it("assembles chunks in order bit-exactly", () => {
    const a = new Uint8Array([1, 2]);
    const b = new Uint8Array([3, 4, 5]);
    expect(Array.from(assembleGosChunks([a, b]))).toEqual([1, 2, 3, 4, 5]);
  });

  it("rejects chunk coverage gaps", () => {
    expect(() =>
      validateGosChunkCoverage(10, [
        { index: 0, byte_size: 4 },
        { index: 1, byte_size: 4 },
      ])
    ).toThrow(/sum/i);
  });
});

describe("GOS sheet keys", () => {
  it("normalizes paths and rejects traversal", () => {
    expect(normalizeGosSheetKey("models\\tower.3dm")).toBe("models/tower.3dm");
    expect(() => normalizeGosSheetKey("../secret.3dm")).toThrow();
    expect(extensionFromFilename("tower.3DM")).toBe(".3dm");
  });
});

describe("GOS manifest", () => {
  it("builds a valid sheet_file manifest", () => {
    const hash = "a".repeat(64);
    const chunkHash = "b".repeat(64);
    const manifest = buildGosSheetManifest({
      sheet_key: "massing.3dm",
      original_filename: "massing.3dm",
      total_size: 100,
      chunk_size: null,
      file_blob_hash: hash,
      chunks: [{ index: 0, blob_hash: chunkHash, byte_size: 100, kind: "sheet_whole" }],
    });
    expect(manifest.schema).toBe("gos_sheet_manifest_v1");
    expect(manifest.ext).toBe(".3dm");
    expect(manifest.chunks).toHaveLength(1);
  });
});
