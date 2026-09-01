/**
 * GOS (Geometry Operating System) types — geometry seals on OOO + CAS pieces.
 * Versioning flow (lanes, Fold) is TEROS; see lib/teros/vocabulary.ts.
 * See ooo/docs/gos-laws.md and ooo/docs/gos-architecture.md.
 */

export const GOS_HASH_ALGO = "sha256" as const;
export const GOS_MODE_SHEET_FILE = "sheet_file" as const;
export const GOS_MODE_HOST_DELTA = "host_delta" as const;

/** Default lane tip (protected from silent overwrite). */
export const GOS_LANE_MAIN = "main" as const;

/** Default chunk size for heavy CAD sheets (4 MiB). */
export const GOS_DEFAULT_CHUNK_BYTES = 4 * 1024 * 1024;

/** Files at or below this size seal as a single piece. */
export const GOS_WHOLE_FILE_THRESHOLD_BYTES = 64 * 1024 * 1024;

/** Absolute ceiling (plan limits may be tighter). */
export const GOS_MAX_SHEET_BYTES = 5 * 1024 * 1024 * 1024;

export type GosHashAlgo = typeof GOS_HASH_ALGO;
export type GosPieceKind = "sheet_chunk" | "sheet_whole" | "geometry";
export type GosMomentMode = typeof GOS_MODE_SHEET_FILE | typeof GOS_MODE_HOST_DELTA;

export type GosChunkRef = {
  index: number;
  blob_hash: string;
  byte_size: number;
  kind: GosPieceKind;
};

/** Human Zip ops (host executed; GOS stores audit + sealed geometry). */
export type GosZipOpKind =
  | "keep_ours"
  | "keep_theirs"
  | "transfer_in_place"
  | "boolean_union"
  | "boolean_difference"
  | "boolean_intersection"
  | "join"
  | "keep_both_offset"
  | "reparent"
  | "instance_swap";

export type GosZipOp = {
  op: GosZipOpKind;
  object_id?: string;
  object_ids?: string[];
  a?: string;
  b?: string;
  /** For transfer_in_place: drop from source lane after place. */
  remove_source?: boolean;
  /** World offset when keep_both_offset (dx, dy, dz). */
  offset?: [number, number, number];
  note?: string;
};

/**
 * Zip audit on a sealed moment. Geometry bytes are authoritative;
 * ops explain what the human accepted (same sheet only).
 */
export type GosZipRecord = {
  schema: "gos_zip_v1";
  sheet_key: string;
  ours_moment_id: string;
  theirs_moment_id: string;
  from_lane_key: string;
  into_lane_key: string;
  host_tool: string | null;
  ops: GosZipOp[];
  accepted_at: string;
};

/** Optional collab stamp carried on sealed moments (see lib/gos/collab-seal). */
export type GosManifestCollab = {
  schema: "gos_collab_v1";
  actor_role_at_seal: string;
  seal_kind: string;
  tool: string | null;
  pinup_id: string | null;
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
  /** Present when this moment is an accepted Zip result (Mode B). */
  zip?: GosZipRecord | null;
  collab?: GosManifestCollab | null;
};

/** Mode A: host geometry pieces (same pool). Universal contract; adapters per CAD. */
export type GosHostDeltaManifest = {
  schema: "gos_host_delta_manifest_v1";
  sheet_key: string;
  host_tool: string;
  document_key: string;
  hash_algo: GosHashAlgo;
  /** Optional Mode B baseline moment for fallback assemble. */
  baseline_moment_id?: string | null;
  pieces: GosChunkRef[];
  /** Host-private payload (entity ids, spatial refs). Opaque to GOS core. */
  host_payload?: Record<string, unknown> | null;
  collab?: GosManifestCollab | null;
};

export type GosManifest = GosSheetManifest | GosHostDeltaManifest;

export type GosMoment = {
  id: string;
  vault_id: string;
  created_by: string;
  parent_moment_id: string | null;
  label: string;
  sheet_key: string;
  lane_key: string;
  mode: GosMomentMode;
  manifest: GosManifest;
  created_at: string;
};

export type GosPieceDescriptor = {
  hash_algo: GosHashAlgo;
  blob_hash: string;
  byte_size: number;
  mime_type?: string;
};

export type GosConcurrentSubmit = {
  code: "CONCURRENT_SUBMIT";
  main_head: string | null;
  your_moment_id: string;
  your_lane_key: string;
  base_moment_id: string | null;
  theirs_moment_id: string | null;
  message: string;
};

export function isGosSheetManifest(m: GosManifest): m is GosSheetManifest {
  return m != null && (m as GosSheetManifest).schema === "gos_sheet_manifest_v1";
}

export function isGosHostDeltaManifest(m: GosManifest): m is GosHostDeltaManifest {
  return m != null && (m as GosHostDeltaManifest).schema === "gos_host_delta_manifest_v1";
}
