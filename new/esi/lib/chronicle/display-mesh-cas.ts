import { createHash } from "node:crypto";

/** OOOM display mesh stored once per sha256. Events keep the hash and a placement matrix. */

const SHA256_HEX = /^[a-f0-9]{64}$/;

export const DISPLAY_MESH_MAX_BYTES = 2_000_000;

/** Column-major 4x4. Translation lives in elements 12, 13, 14. */
export const DISPLAY_MESH_IDENTITY: number[] = [
  1, 0, 0, 0,
  0, 1, 0, 0,
  0, 0, 1, 0,
  0, 0, 0, 1,
];

export type DisplayMeshRef = {
  hash: string;
  matrix: number[];
  bytes: Uint8Array | null;
};

export function sha256Hex(bytes: Uint8Array): string {
  return createHash("sha256").update(bytes).digest("hex");
}

export function isOooDisplayMesh(bytes: Uint8Array): boolean {
  return (
    bytes.length >= 16 &&
    bytes.length <= DISPLAY_MESH_MAX_BYTES &&
    bytes[0] === 0x4f &&
    bytes[1] === 0x4f &&
    bytes[2] === 0x4f &&
    bytes[3] === 0x4d
  );
}

export function assertDisplayMeshHash(hash: string): string {
  const h = String(hash || "").trim().toLowerCase();
  if (!SHA256_HEX.test(h)) throw new Error("mesh hash must be sha256 hex");
  return h;
}

/** One object per vault, shared by every seal that still uses this shape. */
export function displayMeshStoragePath(projectId: string, hash: string): string {
  const id = String(projectId || "").trim();
  if (!id || id.includes("..") || id.includes("/") || id.includes("\\")) {
    throw new Error("project id required");
  }
  return `${id}/ooo-meshes/sha256/${assertDisplayMeshHash(hash)}`;
}

export function displayMeshApiUrl(projectId: string, hash: string): string {
  return `/api/projects/${encodeURIComponent(projectId)}/ooo/mesh/${assertDisplayMeshHash(hash)}`;
}

export function parseDisplayMatrix(raw: unknown): number[] {
  if (!Array.isArray(raw) || raw.length !== 16) return DISPLAY_MESH_IDENTITY.slice();
  const matrix = raw.map((n) => Number(n));
  if (matrix.some((n) => !Number.isFinite(n))) return DISPLAY_MESH_IDENTITY.slice();
  return matrix;
}

/**
 * Bytes win over a claimed hash so a bad stamp cannot store the mesh under the wrong key.
 * A hash with no bytes is a pointer at a blob that was uploaded earlier.
 */
export function normalizeDisplayMeshRef(
  hashRaw: unknown,
  matrixRaw: unknown,
  bytes: Uint8Array | null,
): DisplayMeshRef | null {
  const matrix = parseDisplayMatrix(matrixRaw);
  if (bytes && isOooDisplayMesh(bytes)) {
    return { hash: sha256Hex(bytes), matrix, bytes };
  }
  const claimed = String(hashRaw || "").trim().toLowerCase();
  if (!SHA256_HEX.test(claimed)) return null;
  return { hash: claimed, matrix, bytes: null };
}

export function uniqueMeshHashes(refs: Array<{ hash: string }>): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const ref of refs) {
    const hash = String(ref.hash || "").trim().toLowerCase();
    if (!SHA256_HEX.test(hash) || seen.has(hash)) continue;
    seen.add(hash);
    out.push(hash);
  }
  return out;
}

export type StoredDisplayMeshRef = { hash: string; matrix: number[] };

export function storedMeshRefsFromPayload(raw: unknown): StoredDisplayMeshRef[] {
  if (!Array.isArray(raw)) return [];
  const out: StoredDisplayMeshRef[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const rec = item as Record<string, unknown>;
    const hash = String(rec.hash || "").trim().toLowerCase();
    if (!SHA256_HEX.test(hash)) continue;
    out.push({ hash, matrix: parseDisplayMatrix(rec.matrix) });
  }
  return out;
}
