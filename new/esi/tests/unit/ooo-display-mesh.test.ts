import { describe, expect, it } from "vitest";
import { parseOooDisplayMesh } from "@/lib/chronicle/ooo-display-mesh";

function encodeTriangle(): Uint8Array {
  const verts = 3;
  const faces = 1;
  const bytes = new Uint8Array(12 + verts * 12 + faces * 12);
  const view = new DataView(bytes.buffer);
  bytes[0] = 0x4f;
  bytes[1] = 0x4f;
  bytes[2] = 0x4f;
  bytes[3] = 0x4d;
  view.setUint32(4, verts, true);
  view.setUint32(8, faces, true);
  const xyz = [0, 0, 0, 1, 0, 0, 0, 1, 0];
  let offset = 12;
  for (const n of xyz) {
    view.setFloat32(offset, n, true);
    offset += 4;
  }
  view.setUint32(offset, 0, true);
  view.setUint32(offset + 4, 1, true);
  view.setUint32(offset + 8, 2, true);
  return bytes;
}

describe("parseOooDisplayMesh", () => {
  it("reads an OOOM triangle", () => {
    const mesh = parseOooDisplayMesh(encodeTriangle());
    expect(mesh?.positions.length).toBe(9);
    expect(Array.from(mesh?.indices ?? [])).toEqual([0, 1, 2]);
  });

  it("rejects a still or a short buffer", () => {
    expect(parseOooDisplayMesh(new Uint8Array([0x89, 0x50, 0x4e, 0x47]))).toBeNull();
    expect(parseOooDisplayMesh(new Uint8Array(8))).toBeNull();
  });
});
