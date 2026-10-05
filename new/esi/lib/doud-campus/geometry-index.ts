/**
 * Index of how a Doud host built geometry. Hashes, counts, commands, and vault refs only.
 * Never mesh bytes, record bodies, or Line ciphertext.
 *
 * Future analytics props the server accepts (the Rhino plugin is not rebuilt in this pass):
 * content_hash, geometry_pool_hashes (hex only), blob_hash, canonical_hash, semantic_hash,
 * sha256, vault_id, project_id, object_count, entity_count, byte_size, command, dimension.
 * Connector is the host (rhino, illustrator, revit, and so on).
 * Stripped: mesh, geometry, record_body, pool_bytes, entities, configuration, emails,
 * ciphertext prefixes e2e:v1: and enc:v1:, and strings longer than 2048.
 * team_id and enterprise_id are not taken from the event. The writer attaches them
 * from the person's team and company so one company is not another company's set.
 */

import { normalizeCommandName } from "@/lib/analytics/allowed-events";
import { isCiphertext } from "@/lib/teams/seat-allowance";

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

const EMAIL_KEYS = new Set(["email", "email_address", "user_email"]);

const HASH_KEYS = new Set([
  "content_hash",
  "blob_hash",
  "canonical_hash",
  "semantic_hash",
  "sha256",
]);

const HEX_HASH = /^[a-f0-9]{16,128}$/i;
const EMAIL_VALUE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const HOST_3D = /\b(rhino|revit)\b/i;
const HOST_2D = /\b(illustrator|indesign|photoshop)\b/i;
const PROP_STRING_CAP = 2048;

export type BuildDimension = "2d" | "3d";

export type GeometryIndexDraft = {
  kind: string;
  host: string | null;
  dimension: BuildDimension | null;
  command: string | null;
  vaultId: string | null;
  projectId: string | null;
  contentHash: string | null;
  objectCount: number | null;
  byteSize: number | null;
  /** Company team. Null when the person has no seat. Set by the writer, not the event. */
  teamId: string | null;
  /** Company. Null when the person has no company. Set by the writer, not the event. */
  enterpriseId: string | null;
};

function shortRef(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const value = raw.trim();
  if (!value || value.length > 80 || value.includes("@") || isCiphertext(value)) return null;
  return value;
}

function hashOf(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const value = raw.trim().toLowerCase();
  if (isCiphertext(value) || !HEX_HASH.test(value)) return null;
  return value;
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

function commandOf(raw: unknown): string | null {
  const command = normalizeCommandName(raw);
  if (!command || command.includes("@") || isCiphertext(command)) return null;
  return command;
}

/** Rhino and Revit are 3d. Illustrator, InDesign, and Photoshop are 2d. Explicit dimension wins. */
export function inferBuildDimension(input: {
  host?: string | null;
  command?: string | null;
  explicit?: unknown;
}): BuildDimension | null {
  if (typeof input.explicit === "string" && !isCiphertext(input.explicit)) {
    const value = input.explicit.trim().toLowerCase();
    if (value === "2d" || value === "3d") return value;
  }
  const host = input.host ?? "";
  if (HOST_3D.test(host)) return "3d";
  if (HOST_2D.test(host)) return "2d";
  const command = input.command ?? "";
  if (isCiphertext(command)) return null;
  if (HOST_3D.test(command)) return "3d";
  if (HOST_2D.test(command)) return "2d";
  return null;
}

export function isCampusGeometryEvent(event: string): boolean {
  return CAMPUS_GEOMETRY_EVENTS.has(event);
}

/**
 * Props stored on analytics_events. Mesh, emails, ciphertext, and non-hex hashes stay out.
 * Hash and count fields the indexer reads are kept when they are safe.
 */
export function sanitizeAnalyticsProps(props: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(props)) {
    const key = k.toLowerCase();
    if (BLOCKED_PROP_KEYS.has(key) || EMAIL_KEYS.has(key)) continue;
    if (key === "geometry_pool_hashes") {
      const hashes = poolHashes(v);
      if (hashes.length) out[k] = hashes;
      continue;
    }
    if (typeof v === "string") {
      const value = v.trim();
      if (!value || value.length > PROP_STRING_CAP) continue;
      if (isCiphertext(value) || EMAIL_VALUE.test(value)) continue;
      if (HASH_KEYS.has(key)) {
        const hash = hashOf(value);
        if (hash) out[k] = hash;
        continue;
      }
      if (key === "dimension") {
        const dimension = inferBuildDimension({ explicit: value });
        if (dimension) out[k] = dimension;
        continue;
      }
      out[k] = v;
      continue;
    }
    out[k] = v;
  }
  return out;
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
      contentHash = hashOf(props[key]);
      if (contentHash) break;
    }
  }

  const hostRaw = typeof input.connector === "string" ? input.connector.trim().slice(0, 40) : "";
  const host = hostRaw && !isCiphertext(hostRaw) && !hostRaw.includes("@") ? hostRaw : null;
  const command = commandOf(props.command);
  return {
    kind: input.event,
    host,
    dimension: inferBuildDimension({ host, command, explicit: props.dimension }),
    command,
    vaultId: shortRef(props.vault_id),
    projectId: shortRef(props.project_id),
    contentHash,
    objectCount: hashes.length
      ? hashes.length
      : countOf(props.object_count ?? props.entity_count, 1_000_000),
    byteSize: countOf(props.byte_size, 2_000_000_000),
    teamId: null,
    enterpriseId: null,
  };
}

/** Attach company and team from the seat lookup. Event props cannot set these. */
export function geometryBuildRecord(
  draft: GeometryIndexDraft,
  tenant: { teamId?: string | null; enterpriseId?: string | null },
): GeometryIndexDraft {
  return {
    ...draft,
    teamId: shortRef(tenant.teamId),
    enterpriseId: shortRef(tenant.enterpriseId),
  };
}
