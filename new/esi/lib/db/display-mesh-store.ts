import { readChronicleObject, writeChronicleBytes } from "@/lib/db/chronicle-storage";
import {
  displayMeshStoragePath,
  sha256Hex,
  uniqueMeshHashes,
  type DisplayMeshRef,
  type StoredDisplayMeshRef,
} from "@/lib/chronicle/display-mesh-cas";

async function readHashedMesh(projectId: string, hash: string): Promise<Uint8Array | null> {
  let path: string;
  try {
    path = displayMeshStoragePath(projectId, hash);
  } catch {
    return null;
  }
  const bytes = await readChronicleObject(path);
  if (!bytes || sha256Hex(bytes) !== hash) return null;
  return bytes;
}

/** Write the blob only when this vault does not already have that hash. */
export async function ensureDisplayMesh(
  projectId: string,
  hash: string,
  bytes: Uint8Array,
): Promise<boolean> {
  if (sha256Hex(bytes) !== hash) return false;
  const existing = await readHashedMesh(projectId, hash);
  if (existing) return true;
  await writeChronicleBytes(displayMeshStoragePath(projectId, hash), bytes, "application/octet-stream");
  return true;
}

export async function missingDisplayMeshes(projectId: string, hashes: string[]): Promise<string[]> {
  const unique = uniqueMeshHashes(hashes.map((hash) => ({ hash })));
  const missing: string[] = [];
  await Promise.all(
    unique.map(async (hash) => {
      const hit = await readHashedMesh(projectId, hash);
      if (!hit) missing.push(hash);
    }),
  );
  return missing;
}

export async function readDisplayMesh(
  projectId: string,
  hash: string,
  forkParentProjectId?: string | null,
): Promise<Uint8Array | null> {
  const own = await readHashedMesh(projectId, hash);
  if (own) return own;
  const parent = String(forkParentProjectId || "").trim();
  if (!parent || parent === projectId) return null;
  return readHashedMesh(parent, hash);
}

/** Store new bytes once, then keep every instance (hash + matrix) that is actually on disk. */
export async function commitDisplayMeshRefs(
  projectId: string,
  refs: DisplayMeshRef[],
): Promise<StoredDisplayMeshRef[]> {
  const byHash = new Map<string, Uint8Array>();
  for (const ref of refs) {
    if (ref.bytes && !byHash.has(ref.hash)) byHash.set(ref.hash, ref.bytes);
  }
  for (const [hash, bytes] of byHash) {
    await ensureDisplayMesh(projectId, hash, bytes);
  }
  const needed = uniqueMeshHashes(refs);
  const missing = new Set(await missingDisplayMeshes(projectId, needed));
  return refs
    .filter((ref) => !missing.has(ref.hash))
    .map((ref) => ({ hash: ref.hash, matrix: ref.matrix }));
}
