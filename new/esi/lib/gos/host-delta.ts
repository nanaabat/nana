/**
 * GOS Mode A (host_delta) — universal contract helpers.
 * Adapters (Rhino, Illustrator, Revit, …) emit geometry pieces into the same pool.
 * Mode B (sheet_file) remains the path for every CAD without an adapter.
 */

import { buildGosHostDeltaManifest } from "@/lib/gos/moment-store";
import {
  GOS_MODE_HOST_DELTA,
  type GosChunkRef,
  type GosHostDeltaManifest,
} from "@/lib/gos/types";

export const GOS_HOST_DELTA_MODE = GOS_MODE_HOST_DELTA;

export type GosHostDeltaSealInput = {
  sheet_key: string;
  host_tool: string;
  document_key?: string;
  pieces: GosChunkRef[];
  baseline_moment_id?: string | null;
  host_payload?: Record<string, unknown> | null;
};

/** Validate and normalize a host_delta manifest (host-agnostic). */
export function prepareGosHostDeltaManifest(input: GosHostDeltaSealInput): GosHostDeltaManifest {
  return buildGosHostDeltaManifest({
    sheet_key: input.sheet_key,
    host_tool: input.host_tool,
    document_key: input.document_key || input.sheet_key,
    pieces: input.pieces.map((p, i) => ({
      index: Number(p.index ?? i),
      blob_hash: p.blob_hash,
      byte_size: p.byte_size,
      kind: p.kind === "geometry" ? "geometry" : "geometry",
    })),
    baseline_moment_id: input.baseline_moment_id,
    host_payload: input.host_payload,
  });
}

/** Known host_tool values (open list; unknown tools still seal). */
export const GOS_KNOWN_HOST_TOOLS = [
  "rhino",
  "illustrator",
  "revit",
  "sketchup",
  "autocad",
] as const;

export type GosKnownHostTool = (typeof GOS_KNOWN_HOST_TOOLS)[number];
