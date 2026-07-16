/**
 * GOS piece store — content-addressed CAD pieces via cas_objects.
 */

import { createSupabaseServerClient } from "@/lib/db/server";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { casBlobStorageObjectPath, CAS_BUCKET } from "@/lib/cas/blob-path";
import { assertSha256Hex } from "@/lib/gos/sheet-key";
import { GOS_HASH_ALGO, type GosPieceDescriptor } from "@/lib/gos/types";

export type GosPieceRow = {
  id: string;
  hash_algo: string;
  blob_hash: string;
  byte_size: number;
  storage_path: string;
  mime_type: string | null;
  created_at: string;
};

function casSchemaMissing(msg: string): boolean {
  return /cas_objects|relation .* does not exist|schema cache|PGRST/i.test(msg);
}

export async function gosLookupPiece(params: {
  ownerUserId: string;
  blobHash: string;
  byteSize?: number;
}): Promise<{ exists: false } | { exists: true; object: GosPieceRow }> {
  const blobHash = assertSha256Hex(params.blobHash);
  const supabase = await createSupabaseServerClient();
  let q = supabase
    .from("cas_objects")
    .select("id, hash_algo, blob_hash, byte_size, storage_path, mime_type, created_at")
    .eq("owner_user_id", params.ownerUserId)
    .eq("hash_algo", GOS_HASH_ALGO)
    .eq("blob_hash", blobHash)
    .limit(1);
  if (params.byteSize && params.byteSize > 0) {
    q = q.eq("byte_size", params.byteSize);
  }
  const { data, error } = await q;
  if (error) {
    const msg = String(error.message || "");
    if (casSchemaMissing(msg)) return { exists: false };
    throw new Error(msg);
  }
  const row = Array.isArray(data) && data.length ? (data[0] as Record<string, unknown>) : null;
  if (!row?.id) return { exists: false };
  return {
    exists: true,
    object: {
      id: String(row.id),
      hash_algo: String(row.hash_algo || GOS_HASH_ALGO),
      blob_hash: String(row.blob_hash || ""),
      byte_size: Number(row.byte_size ?? 0),
      storage_path: String(row.storage_path || ""),
      mime_type: row.mime_type != null ? String(row.mime_type) : null,
      created_at: String(row.created_at || ""),
    },
  };
}

export async function gosPresignPieceUpload(params: {
  ownerUserId: string;
  piece: GosPieceDescriptor;
}): Promise<
  | { exists: true; object: GosPieceRow }
  | {
      exists: false;
      bucket: string;
      path: string;
      signedUrl: string;
      token: string;
      mime_type: string;
      byte_size: number;
    }
> {
  const blobHash = assertSha256Hex(params.piece.blob_hash);
  const byteSize = Number(params.piece.byte_size);
  if (!Number.isFinite(byteSize) || byteSize <= 0) throw new Error("Invalid byte_size");

  const existing = await gosLookupPiece({
    ownerUserId: params.ownerUserId,
    blobHash,
    byteSize,
  });
  if (existing.exists) return existing;

  const objectPath = casBlobStorageObjectPath(params.ownerUserId, blobHash);
  const supabase = await createSupabaseServerClient();
  const mime =
    String(params.piece.mime_type || "application/octet-stream").trim() ||
    "application/octet-stream";
  const { data: signed, error: signErr } = await supabase.storage
    .from(CAS_BUCKET)
    .createSignedUploadUrl(objectPath, { upsert: true });

  if (signErr || !signed?.signedUrl || !signed?.token) {
    throw new Error(signErr?.message || "Could not create signed upload URL");
  }

  return {
    exists: false,
    bucket: CAS_BUCKET,
    path: objectPath,
    signedUrl: signed.signedUrl,
    token: signed.token,
    mime_type: mime,
    byte_size: byteSize,
  };
}

export async function gosCompletePieceUpload(params: {
  ownerUserId: string;
  piece: GosPieceDescriptor;
}): Promise<{ cas_object_id: string; storage_path: string; already_registered: boolean }> {
  const blobHash = assertSha256Hex(params.piece.blob_hash);
  const byteSize = Number(params.piece.byte_size);
  if (!Number.isFinite(byteSize) || byteSize <= 0) throw new Error("Invalid byte_size");
  const mime =
    String(params.piece.mime_type || "application/octet-stream").trim() ||
    "application/octet-stream";
  const objectPath = casBlobStorageObjectPath(params.ownerUserId, blobHash);

  const admin = createSupabaseServiceRoleClient();
  const storageClient = admin
    ? admin.storage.from(CAS_BUCKET)
    : (await createSupabaseServerClient()).storage.from(CAS_BUCKET);

  const parent = objectPath.split("/").slice(0, -1).join("/");
  const leafName = objectPath.split("/").pop() || blobHash;
  const { data: listed, error: listErr } = await storageClient.list(parent, { limit: 500 });
  if (listErr) throw new Error(`Storage check failed: ${listErr.message}`);
  const row = (listed ?? []).find((f) => f.name === leafName);
  if (!row) {
    throw new Error("Uploaded object not found in storage. Retry the upload step.");
  }
  const metaSize =
    row.metadata && typeof row.metadata === "object" && "size" in row.metadata
      ? Number((row.metadata as { size?: unknown }).size)
      : NaN;
  if (Number.isFinite(metaSize) && metaSize > 0 && metaSize !== byteSize) {
    throw new Error("Uploaded size does not match declared byte_size (hash mismatch?).");
  }

  const existing = await gosLookupPiece({
    ownerUserId: params.ownerUserId,
    blobHash,
    byteSize,
  });
  if (existing.exists) {
    return {
      cas_object_id: existing.object.id,
      storage_path: existing.object.storage_path,
      already_registered: true,
    };
  }

  const supabase = await createSupabaseServerClient();
  const casObjectId = crypto.randomUUID();
  const { error: insErr } = await supabase.from("cas_objects").insert({
    id: casObjectId,
    owner_user_id: params.ownerUserId,
    hash_algo: GOS_HASH_ALGO,
    blob_hash: blobHash,
    byte_size: byteSize,
    storage_path: objectPath,
    mime_type: mime,
  });

  if (insErr) {
    const msg = String(insErr.message || "");
    if (/duplicate key|unique/i.test(msg)) {
      const again = await gosLookupPiece({
        ownerUserId: params.ownerUserId,
        blobHash,
        byteSize,
      });
      if (again.exists) {
        return {
          cas_object_id: again.object.id,
          storage_path: again.object.storage_path,
          already_registered: true,
        };
      }
    }
    if (casSchemaMissing(msg)) throw new Error("CAS schema not available");
    throw new Error(msg);
  }

  return {
    cas_object_id: casObjectId,
    storage_path: objectPath,
    already_registered: false,
  };
}

/** Ensure every chunk hash exists in the pool for this owner. */
export async function gosAssertPiecesPresent(params: {
  ownerUserId: string;
  chunks: Array<{ blob_hash: string; byte_size: number }>;
}): Promise<void> {
  const missing: string[] = [];
  for (const c of params.chunks) {
    const hit = await gosLookupPiece({
      ownerUserId: params.ownerUserId,
      blobHash: c.blob_hash,
      byteSize: c.byte_size,
    });
    if (!hit.exists) missing.push(c.blob_hash.slice(0, 12));
  }
  if (missing.length) {
    throw new Error(
      `Seal requires all pieces in GOS pool. Missing hashes (prefix): ${missing.join(", ")}`
    );
  }
}
