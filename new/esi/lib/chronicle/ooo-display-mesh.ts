/** OOOM display mesh: magic, uint32 verts, uint32 tris, float32 xyz, uint32 indices. Little-endian. */

export type OooDisplayMesh = {
  positions: Float32Array;
  indices: Uint32Array;
};

export function parseOooDisplayMesh(bytes: Uint8Array): OooDisplayMesh | null {
  if (bytes.length < 12) return null;
  if (bytes[0] !== 0x4f || bytes[1] !== 0x4f || bytes[2] !== 0x4f || bytes[3] !== 0x4d) {
    return null;
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const vertexCount = view.getUint32(4, true);
  const faceCount = view.getUint32(8, true);
  if (
    vertexCount <= 0 ||
    faceCount <= 0 ||
    vertexCount > 200_000 ||
    faceCount > 200_000
  ) {
    return null;
  }
  const need = 12 + vertexCount * 12 + faceCount * 12;
  if (bytes.length < need) return null;

  const positions = new Float32Array(vertexCount * 3);
  let offset = 12;
  for (let i = 0; i < positions.length; i++) {
    positions[i] = view.getFloat32(offset, true);
    offset += 4;
  }
  const indices = new Uint32Array(faceCount * 3);
  for (let i = 0; i < indices.length; i++) {
    const index = view.getUint32(offset, true);
    if (index >= vertexCount) return null;
    indices[i] = index;
    offset += 4;
  }
  return { positions, indices };
}
