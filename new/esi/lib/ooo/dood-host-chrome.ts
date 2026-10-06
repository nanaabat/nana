import { DOUD_COLLAB_COPY } from "@/lib/ooo/doud-collab-branch";

export { DOUD_COLLAB_COPY };

/**
 * Shared Dood chrome for every CAD host. Labels and list rules stay the same
 * whether the panel is Rhino Eto, Illustrator CEP, or a later host.
 * Host adapters only change capture and Land apply.
 *
 * Default surface (Cursor + Apple calm chrome):
 *   Dood · Seals | Moments · vault/sheet · list · Name + Seal
 * This Seal appears only after Open / double-click / → (child place, not a peer tab).
 * Options holds Setup, Tools, Echo, Latest, Branch, Live, Explore.
 * Land is travel: show it only while looking at the past. Echo is a model, not a verb.
 * Looking at another person's branch is Here overlay. It never Lands.
 */

export const DOOD_HOST_CHROME = {
  title: "Doud",
  modelChip: "Echo",
  working: "Working",
  back: "Back",
  seal: "Seal",
  land: "Land",
  latest: "Latest",
  tools: "Tools",
  options: "Options",
  openMoments: "Open",
  thisSeal: "This Seal",
  seals: "Seals",
  moments: "Moments",
  connect: "Connect",
  refresh: "Refresh",
  retrySync: "Retry sync",
  installHub: "/dood",
} as const;

export type DoodListView = "seals" | "moments";

export type DoodSealEntry = {
  recordId: string;
  name: string;
  sealedAt: string;
};

export type DoodHistoryEntry = {
  record_id: string;
  timestamp?: string;
  label?: string;
};

export type DoodListRow = {
  kind: "working" | "seal" | "moment";
  recordId: string;
  name: string;
  timestamp?: string;
};

export function sanitizeSealName(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const s = raw.trim();
  if (!s) return null;
  return s.length > 80 ? s.slice(0, 80).trim() : s;
}

export function classifyIllustratorChange(input: {
  moves: number;
  creates: number;
  removed: number;
  reshapes: number;
}): { change_classes: string[]; channels: string[] } {
  const change_classes: string[] = [];
  const channels: string[] = [];
  if (input.creates > 0) change_classes.push("CREATED");
  if (input.removed > 0) change_classes.push("REMOVED");
  if (input.moves > 0) change_classes.push("MOVED");
  if (input.reshapes > 0) change_classes.push("RESHAPED");
  if (input.moves > 0) channels.push("spatial");
  if (input.creates > 0 || input.removed > 0 || input.reshapes > 0) {
    channels.push("geometry");
  }
  return { change_classes, channels };
}

/** Newest-first Seals plus a Working row for the current tip. */
export function buildSealRows(
  seals: DoodSealEntry[],
  timelineHead: string | null,
): DoodListRow[] {
  const rows: DoodListRow[] = [];
  if (timelineHead) {
    rows.push({ kind: "working", recordId: timelineHead, name: DOOD_HOST_CHROME.working });
  }
  const sorted = seals.slice().sort((a, b) => b.sealedAt.localeCompare(a.sealedAt));
  for (const seal of sorted) {
    rows.push({
      kind: "seal",
      recordId: seal.recordId,
      name: seal.name,
      timestamp: seal.sealedAt,
    });
  }
  return rows;
}

/**
 * Moments that led to a Seal tip: after the previous Seal (exclusive) through this tip.
 * Working uses the last Seal as the exclusive start.
 */
export function momentsInSpan(
  entries: DoodHistoryEntry[],
  seals: DoodSealEntry[],
  tipRecordId: string | null,
): DoodHistoryEntry[] {
  if (!tipRecordId || entries.length === 0) return [];
  const order = new Map(entries.map((e, i) => [e.record_id, i]));
  const tipIndex = order.get(tipRecordId);
  if (tipIndex === undefined) return [];

  const sealTips = seals
    .map((s) => ({ id: s.recordId, index: order.get(s.recordId) }))
    .filter((s): s is { id: string; index: number } => s.index !== undefined)
    .sort((a, b) => a.index - b.index);

  let start = 0;
  for (const seal of sealTips) {
    if (seal.index < tipIndex) start = seal.index + 1;
  }
  return entries.slice(start, tipIndex + 1);
}

export type DoodPathAssignment = {
  uuid: string;
  matrix?: number[];
  center?: number[] | null;
  geometry?: unknown;
};

/** Overlay stored path geometry onto pull-configuration pose assignments. */
export function attachPathGeometry(
  assignments: DoodPathAssignment[],
  snapshotByUuid: Record<string, unknown> | null | undefined,
): DoodPathAssignment[] {
  if (!snapshotByUuid) return assignments;
  return assignments.map((row) => {
    const geometry = snapshotByUuid[row.uuid];
    if (!geometry) return row;
    return { ...row, geometry };
  });
}

export function chronicleEventFromRecord(input: {
  recordId: string;
  label: string;
  timestamp: string;
  timelineId?: string;
  changeClasses?: string[];
  channels?: string[];
  hostTool?: string;
  branchName?: string;
  actorLabel?: string;
  branchKind?: "main" | "branch";
}): {
  client_event_id: string;
  event_kind: "action";
  event_name: string;
  change_unit_label: string;
  branch_name: string;
  source_tool: string;
  actor_type: "human";
  happened_at: string;
  payload: Record<string, unknown>;
} {
  const changeClasses = input.changeClasses ?? [];
  const channels = input.channels ?? [];
  const hostTool = input.hostTool || "illustrator";
  const branchName = input.branchName || "main";
  const branchKind = input.branchKind || (branchName === "main" ? "main" : "branch");
  const payload: Record<string, unknown> = {
    actor_label: input.actorLabel || "Owner",
    record_id: input.recordId,
    timeline_id: input.timelineId || "tl_main",
    host_tool: hostTool,
    branch_kind: branchKind,
  };
  if (changeClasses.length) payload.change_classes = changeClasses;
  if (channels.length) payload.channels = channels;
  return {
    client_event_id: input.recordId,
    event_kind: "action",
    event_name: `${hostTool}_action`,
    change_unit_label: input.label,
    branch_name: branchName,
    source_tool: hostTool,
    actor_type: "human",
    happened_at: input.timestamp,
    payload,
  };
}
