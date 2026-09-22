import { describe, expect, it } from "vitest";
import {
  DISPLAY_MESH_IDENTITY,
  displayMeshApiUrl,
  displayMeshStoragePath,
  normalizeDisplayMeshRef,
  sha256Hex,
  storedMeshRefsFromPayload,
  uniqueMeshHashes,
} from "@/lib/chronicle/display-mesh-cas";

function encodeTriangle(): Uint8Array {
  const bytes = new Uint8Array(12 + 3 * 12 + 12);
  const view = new DataView(bytes.buffer);
  bytes[0] = 0x4f;
  bytes[1] = 0x4f;
  bytes[2] = 0x4f;
  bytes[3] = 0x4d;
  view.setUint32(4, 3, true);
  view.setUint32(8, 1, true);
  return bytes;
}

describe("display mesh content address", () => {
  it("stores one blob per hash and keeps a matrix per instance", () => {
    const bytes = encodeTriangle();
    const hash = sha256Hex(bytes);
    const moved = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 12, 0, 4, 1];
    const first = normalizeDisplayMeshRef("not-a-hash", moved, bytes);
    const second = normalizeDisplayMeshRef(hash, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 8, 0, 1], null);
    expect(first?.hash).toBe(hash);
    expect(first?.matrix[12]).toBe(12);
    expect(second?.bytes).toBeNull();
    expect(uniqueMeshHashes([first!, second!])).toEqual([hash]);
    expect(displayMeshStoragePath("44726b9d-vault", hash)).toBe(
      `44726b9d-vault/ooo-meshes/sha256/${hash}`,
    );
    expect(displayMeshApiUrl("44726b9d-vault", hash)).toBe(
      `/api/projects/44726b9d-vault/ooo/mesh/${hash}`,
    );
  });

  it("reads stored refs and ignores a bad hash", () => {
    const refs = storedMeshRefsFromPayload([
      { hash: "ab".repeat(32), matrix: DISPLAY_MESH_IDENTITY },
      { hash: "nope", matrix: DISPLAY_MESH_IDENTITY },
    ]);
    expect(refs).toHaveLength(1);
    expect(refs[0]?.matrix).toEqual(DISPLAY_MESH_IDENTITY);
    expect(normalizeDisplayMeshRef("zz", null, new Uint8Array([1, 2, 3, 4]))).toBeNull();
  });
});
