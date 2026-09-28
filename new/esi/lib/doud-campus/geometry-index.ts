/**
 * Index of geometry builds for later training.
 * Hashes, counts, commands, and vault refs only. Never mesh bytes.
 */

import { normalizeCommandName } from "@/lib/analytics/allowed-events";

export const CAMPUS_GEOMETRY_EVENTS = new Set([
  "record.submitted",
  "echo.seal",
  "command.used",
  "land.completed",
  "tip_cad.committed",
]);

const BLOCKED_PROP_KEYS = new Set([
  "mesh",
  "geometry",
  "record_body",
  "pool_bytes",
  "entities",
  "configuration",
]);

const HEX_HASH = /^[a-f0-9]{16,128}$/i;

export type GeometryIndexDraft = {
  kind: string;
  host: string | null;
  command: string | null;
  vaultId: string | null;
  projectId: string | null;
  contentHash: string | null;
  objectCount: number | null;
  byteSize: number | null;
};

function shortRef(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const value = raw.trim();
  if (!value || value.length > 80 || value.includes("@")) return null;
  return value;
}

function hashOf(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const value = raw.trim().toLowerCase();
  return HEX_HASH.test(value) ? value : null;
}

function countOf(raw: unknown, max: number): number | null {
  const n = typeof raw === "number" ? raw : typeof raw === "string" ? Number(raw) : NaN;
  if (!Number.isFinite(n) || n < 0 || n > max) return null;
  return Math.round(n);
}

function poolHashes(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  for (const item of raw) {
    const hash = hashOf(item);
    if (hash) out.push(hash);
    if (out.length >= 32) break;
  }
  return out;
}

export function isCampusGeometryEvent(event: string): boolean {
  return CAMPUS_GEOMETRY_EVENTS.has(event);
}

/** Pull a training index row from an analytics event. Drops mesh and long strings. */
export function geometryIndexFromEvent(input: {
  event: string;
  connector?: string | null;
  props?: Record<string, unknown> | null;
}): GeometryIndexDraft | null {
  if (!isCampusGeometryEvent(input.event)) return null;
  const props = input.props ?? {};
  const hashes = poolHashes(props.geometry_pool_hashes);
  let contentHash: string | null = hashes[0] ?? null;
  if (!contentHash) {
    for (const key of ["blob_hash", "content_hash", "canonical_hash", "semantic_hash", "sha256"]) {
      if (BLOCKED_PROP_KEYS.has(key)) continue;
      contentHash = hashOf(props[key]);
      if (contentHash) break;
    }
  }

  const host = typeof input.connector === "string" ? input.connector.trim().slice(0, 40) : "";
  return {
    kind: input.event,
    host: host || null,
    command: normalizeCommandName(props.command),
    vaultId: shortRef(props.vault_id),
    projectId: shortRef(props.project_id),
    contentHash,
    objectCount: hashes.length
      ? hashes.length
      : countOf(props.object_count ?? props.entity_count, 1_000_000),
    byteSize: countOf(props.byte_size, 2_000_000_000),
  };
}
