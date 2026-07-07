/** Content-addressed blob path under the state-files bucket (user-scoped). */

export const CAS_BUCKET = "state-files";

const SHA256_HEX = /^[a-f0-9]{64}$/;

export function assertSha256Hex(blobHash: string): string {
  const h = String(blobHash || "").trim().toLowerCase();
  if (!SHA256_HEX.test(h)) throw new Error("blob_hash must be a 64-char hex sha256");
  return h;
}

/** Storage object key: `<uid>/cas/sha256/<sha256>` — deduped per owner + hash + size in DB. */
export function casBlobStorageObjectPath(userId: string, blobHash: string): string {
  const uid = String(userId || "").trim();
  if (!uid) throw new Error("user id required");
  const h = assertSha256Hex(blobHash);
  return `${uid}/cas/sha256/${h}`;
}
