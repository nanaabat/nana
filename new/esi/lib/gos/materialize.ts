/**
 * Materialize a GOS moment: signed download URLs for each piece (exact assemble client-side).
 */

import { createSupabaseServerClient } from "@/lib/db/server";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { CAS_BUCKET } from "@/lib/cas/blob-path";
import { gosLookupPiece } from "@/lib/gos/piece-store";
import type { GosMoment } from "@/lib/gos/types";

export type GosMaterializeChunk = {
  index: number;
  blob_hash: string;
  byte_size: number;
  kind: string;
  signed_url: string;
  expires_in: number;
};

export type GosMaterializeResult = {
  moment_id: string;
  vault_id: string;
  sheet_key: string;
  original_filename: string;
  file_blob_hash: string;
  total_size: number;
  assemble: "concat_chunks_in_index_order";
  chunks: GosMaterializeChunk[];
};

const DEFAULT_TTL_SEC = 15 * 60;

export async function materializeGosMoment(params: {
  moment: GosMoment;
  ownerUserId: string;
  expiresInSec?: number;
}): Promise<GosMaterializeResult> {
  const expiresIn = Math.min(Math.max(params.expiresInSec ?? DEFAULT_TTL_SEC, 60), 60 * 60);
  const admin = createSupabaseServiceRoleClient();
  const storage = admin
    ? admin.storage.from(CAS_BUCKET)
    : (await createSupabaseServerClient()).storage.from(CAS_BUCKET);

  const chunks: GosMaterializeChunk[] = [];
  for (const c of params.moment.manifest.chunks) {
    const hit = await gosLookupPiece({
      ownerUserId: params.ownerUserId,
      blobHash: c.blob_hash,
      byteSize: c.byte_size,
    });
    if (!hit.exists) {
      throw new Error(`Missing piece for materialize: ${c.blob_hash.slice(0, 12)}`);
    }
    const { data, error } = await storage.createSignedUrl(hit.object.storage_path, expiresIn);
    if (error || !data?.signedUrl) {
      throw new Error(error?.message || "Could not create signed download URL");
    }
    chunks.push({
      index: c.index,
      blob_hash: c.blob_hash,
      byte_size: c.byte_size,
      kind: c.kind,
      signed_url: data.signedUrl,
      expires_in: expiresIn,
    });
  }

  chunks.sort((a, b) => a.index - b.index);

  return {
    moment_id: params.moment.id,
    vault_id: params.moment.vault_id,
    sheet_key: params.moment.sheet_key,
    original_filename: params.moment.manifest.original_filename,
    file_blob_hash: params.moment.manifest.file_blob_hash,
    total_size: params.moment.manifest.total_size,
    assemble: "concat_chunks_in_index_order",
    chunks,
  };
}
