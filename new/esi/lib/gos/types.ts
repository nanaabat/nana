/**
 * GOS (Geometry Object Store) types — CAD-native sheet moments + CAS pieces.
 * See ooo/docs/gos-laws.md and ooo/docs/gos-architecture.md.
 */

export const GOS_HASH_ALGO = "sha256" as const;
export const GOS_MODE_SHEET_FILE = "sheet_file" as const;

/** Default chunk size for heavy CAD sheets (4 MiB). */
export const GOS_DEFAULT_CHUNK_BYTES = 4 * 1024 * 1024;

/** Files at or below this size seal as a single piece. */
export const GOS_WHOLE_FILE_THRESHOLD_BYTES = 64 * 1024 * 1024;

/** Absolute ceiling (plan limits may be tighter). */
export const GOS_MAX_SHEET_BYTES = 5 * 1024 * 1024 * 1024;

export type GosHashAlgo = typeof GOS_HASH_ALGO;
export type GosPieceKind = "sheet_chunk" | "sheet_whole" | "geometry";
export type GosMomentMode = typeof GOS_MODE_SHEET_FILE;

export type GosChunkRef = {
  index: number;
  blob_hash: string;
  byte_size: number;
  kind: GosPieceKind;
};

export type GosSheetManifest = {
  schema: "gos_sheet_manifest_v1";
  sheet_key: string;
  original_filename: string;
  ext: string;
  total_size: number;
  chunk_size: number | null;
  hash_algo: GosHashAlgo;
  /** Hash of the full assembled file (bit-exact identity). */
  file_blob_hash: string;
  chunks: GosChunkRef[];
};

export type GosMoment = {
  id: string;
  vault_id: string;
  created_by: string;
  parent_moment_id: string | null;
  label: string;
  sheet_key: string;
  mode: GosMomentMode;
  manifest: GosSheetManifest;
  created_at: string;
};

export type GosPieceDescriptor = {
  hash_algo: GosHashAlgo;
  blob_hash: string;
  byte_size: number;
  mime_type?: string;
};
