/**
 * Geometry intelligence a future Doud model can read.
 * Counts, short command names, hosts, and a short command sequence.
 * Not weights and not an LLM. Mesh, hashes, line text, and emails stay out.
 *
 * The stored writer is public.rebuild_doud_geometry_scope. Keep that SQL in step
 * with these caps, the label filter, and the last-12 distinct command order.
 */

export const GEOMETRY_INTELLIGENCE_COMMAND_CAP = 24;
export const GEOMETRY_INTELLIGENCE_HOST_CAP = 16;
export const GEOMETRY_INTELLIGENCE_SEQUENCE_CAP = 12;

export type GeometryIntelligenceScope = "user" | "team" | "company";

export type GeometryBuildFact = {
  userId: string;
  teamId?: string | null;
  enterpriseId?: string | null;
  dimension?: "2d" | "3d" | null;
  command?: string | null;
  host?: string | null;
  capturedAt?: string | null;
};

export type NamedCount = { name: string; count: number };

export type GeometryIntelligenceRecord = {
  scope: GeometryIntelligenceScope;
  scopeId: string;
  builds: number;
  builds2d: number;
  builds3d: number;
  buildsUnknown: number;
  commands: NamedCount[];
  hosts: NamedCount[];
  /** Last distinct commands, oldest first. Empty when captured_at order is flat. */
  sequence: string[];
};

const CIPHERTEXT = /^(e2e:v1:|enc:v1:)/i;

function compareName(a: string, b: string): number {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

/** Command and host names already on the index. Drop ciphertext, emails, and long strings. */
export function geometryLabel(raw: string | null | undefined, maxLen: number): string | null {
  if (typeof raw !== "string") return null;
  const value = raw.trim();
  if (!value || value.length > maxLen || value.includes("@") || CIPHERTEXT.test(value)) return null;
  return value;
}

function factsForScope(
  rows: GeometryBuildFact[],
  scope: GeometryIntelligenceScope,
  scopeId: string,
): GeometryBuildFact[] {
  return rows.filter((row) => {
    if (scope === "user") return row.userId === scopeId;
    if (scope === "team") return Boolean(row.teamId) && row.teamId === scopeId;
    return Boolean(row.enterpriseId) && row.enterpriseId === scopeId;
  });
}

function topCounts(values: string[], cap: number): NamedCount[] {
  const counts = new Map<string, number>();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  return [...counts.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || compareName(a.name, b.name))
    .slice(0, cap);
}

/**
 * Last N distinct commands in captured_at order.
 * Each name is kept at its latest time. When the cap cuts a tie, the name that
 * sorts later is kept. Empty when fewer than two distinct timestamps exist.
 */
export function geometryCommandSequence(rows: GeometryBuildFact[]): string[] {
  const stamped: { command: string; at: number }[] = [];
  for (const row of rows) {
    const command = geometryLabel(row.command, 128);
    const at = typeof row.capturedAt === "string" ? Date.parse(row.capturedAt) : NaN;
    if (!command || !Number.isFinite(at)) continue;
    stamped.push({ command, at });
  }
  const times = new Set(stamped.map((row) => row.at));
  if (times.size < 2) return [];
  stamped.sort((a, b) => a.at - b.at || compareName(a.command, b.command));
  const seen = new Set<string>();
  const recent: string[] = [];
  for (let i = stamped.length - 1; i >= 0; i--) {
    const command = stamped[i].command;
    if (seen.has(command)) continue;
    seen.add(command);
    recent.push(command);
    if (recent.length >= GEOMETRY_INTELLIGENCE_SEQUENCE_CAP) break;
  }
  recent.reverse();
  return recent;
}

/** One scope. Null when that id has no geometry rows, including a null team or company id. */
export function rollGeometryIntelligence(
  rows: GeometryBuildFact[],
  scope: GeometryIntelligenceScope,
  scopeId: string,
): GeometryIntelligenceRecord | null {
  if (!scopeId) return null;
  const scoped = factsForScope(rows, scope, scopeId);
  if (scoped.length === 0) return null;
  let builds2d = 0;
  let builds3d = 0;
  let buildsUnknown = 0;
  const commands: string[] = [];
  const hosts: string[] = [];
  for (const row of scoped) {
    if (row.dimension === "2d") builds2d += 1;
    else if (row.dimension === "3d") builds3d += 1;
    else buildsUnknown += 1;
    const command = geometryLabel(row.command, 128);
    const host = geometryLabel(row.host, 40);
    if (command) commands.push(command);
    if (host) hosts.push(host);
  }
  return {
    scope,
    scopeId,
    builds: scoped.length,
    builds2d,
    builds3d,
    buildsUnknown,
    commands: topCounts(commands, GEOMETRY_INTELLIGENCE_COMMAND_CAP),
    hosts: topCounts(hosts, GEOMETRY_INTELLIGENCE_HOST_CAP),
    sequence: geometryCommandSequence(scoped),
  };
}

/**
 * User rollups always. Team and company rollups only when that id is set.
 * Historical index rows have null team_id and enterprise_id, so they stay user-only.
 */
export function rollGeometryIntelligenceScopes(rows: GeometryBuildFact[]): GeometryIntelligenceRecord[] {
  const users: string[] = [];
  const teams: string[] = [];
  const companies: string[] = [];
  const seenUser = new Set<string>();
  const seenTeam = new Set<string>();
  const seenCompany = new Set<string>();
  for (const row of rows) {
    if (row.userId && !seenUser.has(row.userId)) {
      seenUser.add(row.userId);
      users.push(row.userId);
    }
    if (row.teamId && !seenTeam.has(row.teamId)) {
      seenTeam.add(row.teamId);
      teams.push(row.teamId);
    }
    if (row.enterpriseId && !seenCompany.has(row.enterpriseId)) {
      seenCompany.add(row.enterpriseId);
      companies.push(row.enterpriseId);
    }
  }
  const out: GeometryIntelligenceRecord[] = [];
  for (const id of users) {
    const row = rollGeometryIntelligence(rows, "user", id);
    if (row) out.push(row);
  }
  for (const id of teams) {
    const row = rollGeometryIntelligence(rows, "team", id);
    if (row) out.push(row);
  }
  for (const id of companies) {
    const row = rollGeometryIntelligence(rows, "company", id);
    if (row) out.push(row);
  }
  return out;
}
