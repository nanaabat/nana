/**
 * Pure chunk planning / assemble helpers for heavy CAD sheets (GOS Mode B).
 */

import {
  GOS_DEFAULT_CHUNK_BYTES,
  GOS_WHOLE_FILE_THRESHOLD_BYTES,
  type GosChunkRef,
  type GosPieceKind,
} from "@/lib/gos/types";

export type GosChunkPlan = {
  chunk_size: number | null;
  chunks: Array<{ index: number; offset: number; length: number; kind: GosPieceKind }>;
};

/** Plan how to split a sheet of `totalSize` bytes. */
export function planGosChunks(
  totalSize: number,
  opts?: { chunkBytes?: number; wholeThreshold?: number }
): GosChunkPlan {
  const size = Number(totalSize);
  if (!Number.isFinite(size) || size <= 0) {
    throw new Error("total_size must be a positive number");
  }
  const threshold = opts?.wholeThreshold ?? GOS_WHOLE_FILE_THRESHOLD_BYTES;
  const chunkBytes = opts?.chunkBytes ?? GOS_DEFAULT_CHUNK_BYTES;
  if (!Number.isFinite(chunkBytes) || chunkBytes <= 0) {
    throw new Error("chunk_size must be a positive number");
  }

  if (size <= threshold) {
    return {
      chunk_size: null,
      chunks: [{ index: 0, offset: 0, length: size, kind: "sheet_whole" }],
    };
  }

  const chunks: GosChunkPlan["chunks"] = [];
  let offset = 0;
  let index = 0;
  while (offset < size) {
    const length = Math.min(chunkBytes, size - offset);
    chunks.push({ index, offset, length, kind: "sheet_chunk" });
    offset += length;
    index += 1;
  }
  return { chunk_size: chunkBytes, chunks };
}

/** Validate a sealed chunk list covers `totalSize` without gaps/overlaps. */
export function validateGosChunkCoverage(
  totalSize: number,
  chunks: Pick<GosChunkRef, "index" | "byte_size">[]
): void {
  if (!chunks.length) throw new Error("manifest.chunks must not be empty");
  const sorted = [...chunks].sort((a, b) => a.index - b.index);
  for (let i = 0; i < sorted.length; i++) {
    if (sorted[i].index !== i) throw new Error("manifest.chunks indexes must be contiguous from 0");
    if (!Number.isFinite(sorted[i].byte_size) || sorted[i].byte_size <= 0) {
      throw new Error("each chunk byte_size must be positive");
    }
  }
  const sum = sorted.reduce((acc, c) => acc + c.byte_size, 0);
  if (sum !== totalSize) {
    throw new Error(`chunk sizes sum to ${sum} but total_size is ${totalSize}`);
  }
}

/** Concatenate chunk buffers in index order (bit-exact assemble). */
export function assembleGosChunks(chunks: Uint8Array[]): Uint8Array {
  const total = chunks.reduce((acc, c) => acc + c.byteLength, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.byteLength;
  }
  return out;
}

/** Bytes that would need upload if `presentHashes` are already in the pool. */
export function gosUploadBytesNeeded(
  chunks: Pick<GosChunkRef, "blob_hash" | "byte_size">[],
  presentHashes: Set<string>
): number {
  let n = 0;
  for (const c of chunks) {
    const h = String(c.blob_hash || "").toLowerCase();
    if (!presentHashes.has(h)) n += c.byte_size;
  }
  return n;
}
