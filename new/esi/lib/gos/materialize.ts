/**
 * Materialize a GOS moment: signed download URLs for each piece (exact assemble client-side).
 */

import { createSupabaseServerClient } from "@/lib/db/server";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { CAS_BUCKET } from "@/lib/cas/blob-path";
import { gosLookupPiece } from "@/lib/gos/piece-store";
import {
  isGosHostDeltaManifest,
  isGosSheetManifest,
  type GosMoment,
} from "@/lib/gos/types";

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
  lane_key: string;
  mode: string;
  original_filename: string | null;
  file_blob_hash: string | null;
  total_size: number | null;
  host_tool: string | null;
  assemble: "concat_chunks_in_index_order" | "host_apply_pieces";
  chunks: GosMaterializeChunk[];
};

const DEFAULT_TTL_SEC = 15 * 60;

export async function materializeGosMoment(params: {
  moment: GosMoment;
  /** Piece owner for CAS lookup; defaults to moment creator (collab-safe). */
  pieceOwnerUserId?: string;
  expiresInSec?: number;
}): Promise<GosMaterializeResult> {
  const expiresIn = Math.min(Math.max(params.expiresInSec ?? DEFAULT_TTL_SEC, 60), 60 * 60);
  const pieceOwner = params.pieceOwnerUserId || params.moment.created_by;
  const admin = createSupabaseServiceRoleClient();
  const storage = admin
    ? admin.storage.from(CAS_BUCKET)
    : (await createSupabaseServerClient()).storage.from(CAS_BUCKET);

  const manifest = params.moment.manifest;
  const pieceRefs = isGosSheetManifest(manifest)
    ? manifest.chunks
    : isGosHostDeltaManifest(manifest)
      ? manifest.pieces
      : [];

  if (!pieceRefs.length) {
    throw new Error("Moment has no pieces to materialize");
  }

  const chunks: GosMaterializeChunk[] = [];
  for (const c of pieceRefs) {
    const hit = await gosLookupPiece({
      ownerUserId: pieceOwner,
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

  if (isGosSheetManifest(manifest)) {
    return {
      moment_id: params.moment.id,
      vault_id: params.moment.vault_id,
      sheet_key: params.moment.sheet_key,
      lane_key: params.moment.lane_key,
      mode: params.moment.mode,
      original_filename: manifest.original_filename,
      file_blob_hash: manifest.file_blob_hash,
      total_size: manifest.total_size,
      host_tool: null,
      assemble: "concat_chunks_in_index_order",
      chunks,
    };
  }

  if (isGosHostDeltaManifest(manifest)) {
    return {
      moment_id: params.moment.id,
      vault_id: params.moment.vault_id,
      sheet_key: params.moment.sheet_key,
      lane_key: params.moment.lane_key,
      mode: params.moment.mode,
      original_filename: null,
      file_blob_hash: null,
      total_size: null,
      host_tool: manifest.host_tool,
      assemble: "host_apply_pieces",
      chunks,
    };
  }

  throw new Error("Unsupported GOS manifest schema");
}
