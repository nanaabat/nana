import { ingestOooHistoryRows, listOooChronicleTimeline } from "@/lib/db/ooo-chronicle";
import { modelPresentationFromPayload, previewUrlForViewportPayload } from "@/lib/db/ooo-viewport-capture";
import { getVaultLinkByProjectId, getVaultLinkByVaultId } from "@/lib/db/ooo-vault-links";
import { listOooMoments } from "@/lib/db/ooo-moments";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import type { PublicChronicleFrame } from "@/lib/db/public-chronicle";
import type { OooHistoryIngestRow } from "@/lib/ooo/chronicle-identity";
import { normalizeCadHostTool, resolveEchoSourceTool } from "@/lib/ooo/cad-host";
import type { OooMoment } from "@/types/ooo-moment";

function momentToIngestRow(moment: OooMoment, branchName?: string | null): OooHistoryIngestRow {
  const label =
    moment.label?.trim() ||
    (moment.command?.trim() ? `${moment.command}` : null) ||
    "History step";

  const sourceTool = resolveEchoSourceTool({
    sourceTool: moment.host_tool ?? (moment as { source_tool?: string }).source_tool ?? null,
    payload: {
      command: moment.command,
      host_tool: moment.host_tool,
    },
    // Legacy rows with no host still read as Rhino. New hosts must send host_tool.
    fallback: moment.host_tool ? null : "rhino",
  });
  const sheetKey = String(moment.sheet_key || moment.filename || "").trim();
  const sealNote = /^\[seal\]/i.test(label) ? label.replace(/^\[seal\]\s*/i, "").trim() : "";

  return {
    client_event_id: moment.record_id,
    event_kind: "action",
    event_name: moment.command?.trim() || `${sourceTool}_action`,
    change_unit_label: label,
    branch_name: moment.branch_label ?? branchName ?? "main",
    source_tool: sourceTool,
    actor_type: "human",
    happened_at: moment.recorded_at,
    payload: {
      actor_label: moment.actor?.trim() || "Owner",
      record_id: moment.record_id,
      timeline_id: moment.timeline_id,
      command: moment.command,
      host_tool: sourceTool,
      ...(sheetKey ? { sheet_key: sheetKey, filename: sheetKey } : {}),
      ...(sealNote ? { seal_note: sealNote } : {}),
    },
  };
}

/** Test seam: chronicle row a host moment becomes. */
export function chronicleIngestRowForMoment(moment: OooMoment) {
  return momentToIngestRow(moment);
}

/** Mirror one Rhino moment into ooo_events so the web time machine spindle updates. */
export async function mirrorMomentToChronicle(input: {
  userId: string;
  vaultId: string;
  moment: OooMoment;
}): Promise<void> {
  const link = await getVaultLinkByVaultId(input.vaultId);
  if (!link) return;

  await ingestOooHistoryRows({
    projectId: link.esi_project_id,
    userId: input.userId,
    rows: [momentToIngestRow(input.moment)],
  });
}

/** Backfill ooo_events from ooo_moments for a linked ESI project. */
export async function syncMomentsToChronicle(projectId: string, userId: string): Promise<number> {
  const link = await getVaultLinkByProjectId(projectId);
  if (!link) return 0;

  const moments = await listOooMoments(link.vault_id);
  if (moments.length === 0) return 0;

  const rows = moments.map((m) => momentToIngestRow(m));
  const result = await ingestOooHistoryRows({ projectId, userId, rows });
  return result.inserted;
}

export function momentsToChronicleFrames(moments: OooMoment[]): PublicChronicleFrame[] {
  return moments.map((m, i) => {
    const label =
      m.label?.trim() ||
      (m.command?.trim() ? m.command.trim() : "History step");
    return {
      stateId: m.record_id,
      label,
      previewUrl: null,
      previewKind: "none" as const,
      createdAt: m.recorded_at,
      index: i + 1,
      isLatest: i === moments.length - 1,
      eventKind: "action",
      actorLabel: m.actor?.trim() || "Owner",
      oooEventId: m.record_id,
      branchName: m.branch_label ?? "main",
      tool: normalizeCadHostTool(
        (m as { source_tool?: string; host_tool?: string }).source_tool ??
          (m as { host_tool?: string }).host_tool ??
          "rhino",
      ),
    };
  });
}

/** Merge Rhino viewport PNGs from ooo_events onto moment-based frames. */
export async function enrichFramesWithViewportPreviews(
  projectId: string,
  frames: PublicChronicleFrame[],
): Promise<PublicChronicleFrame[]> {
  if (frames.length === 0) return frames;

  const admin = createSupabaseServiceRoleClient();
  if (!admin) return frames;

  const { data: projectRow } = await admin
    .from("projects")
    .select("fork_parent_id")
    .eq("id", projectId)
    .maybeSingle();
  const forkParentProjectId =
    (projectRow as { fork_parent_id?: string | null } | null)?.fork_parent_id != null
      ? String((projectRow as { fork_parent_id?: string | null }).fork_parent_id).trim() || null
      : null;

  const recordIds = frames
    .map((f) => f.oooEventId ?? f.stateId)
    .filter((id): id is string => Boolean(id));
  if (recordIds.length === 0) return frames;

  const { data, error } = await admin
    .from("ooo_events")
    .select("client_event_id, payload")
    .eq("project_id", projectId)
    .in("client_event_id", recordIds);

  if (error) return frames;

  const payloadByRecord = new Map<string, Record<string, unknown>>();
  for (const row of data ?? []) {
    const id = row.client_event_id != null ? String(row.client_event_id) : "";
    if (!id) continue;
    payloadByRecord.set(
      id,
      row.payload && typeof row.payload === "object" ? (row.payload as Record<string, unknown>) : {},
    );
  }

  return Promise.all(
    frames.map(async (frame) => {
      const key = frame.oooEventId ?? frame.stateId;
      const payload = key ? payloadByRecord.get(key) : undefined;
      if (!payload) return frame;

      const viewportUrl = await previewUrlForViewportPayload(
        payload,
        projectId,
        key,
        forkParentProjectId,
      );
      const presented = modelPresentationFromPayload(projectId, payload, key);
      if (!viewportUrl && !presented.modelUrl && !presented.modelRefs?.length) return frame;

      return {
        ...frame,
        ...(viewportUrl ? { previewUrl: viewportUrl, previewKind: "image" as const } : {}),
        modelUrl: presented.modelUrl ?? frame.modelUrl ?? null,
        modelRefs: presented.modelRefs ?? frame.modelRefs ?? null,
      };
    }),
  );
}

/** Recover ooo_moments rows from chronicle events when journal-first never POSTed moments. */
export async function listMomentsFromChronicleEvents(
  vaultId: string,
  timelineId?: string,
): Promise<OooMoment[]> {
  const link = await getVaultLinkByVaultId(vaultId);
  if (!link) return [];

  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];

  const { data, error } = await admin
    .from("ooo_events")
    .select("client_event_id, event_kind, event_name, change_unit_label, happened_at, payload, branch_name")
    .eq("project_id", link.esi_project_id)
    .order("happened_at", { ascending: true })
    .limit(500);

  if (error || !data?.length) return [];

  const wantTimeline = timelineId?.trim() || "";
  const out: OooMoment[] = [];
  for (const row of data) {
    const payload =
      row.payload && typeof row.payload === "object"
        ? (row.payload as Record<string, unknown>)
        : {};
    const recordId = String(payload.record_id || row.client_event_id || "").trim();
    if (!recordId) continue;
    const kind = String(row.event_kind || "action");
    if (kind === "genesis" || kind === "decision") continue;
    const eventTimeline = String(payload.timeline_id || "tl_main");
    if (wantTimeline && eventTimeline !== wantTimeline) continue;
    out.push({
      id: recordId,
      vault_id: vaultId,
      record_id: recordId,
      timeline_id: eventTimeline,
      label: row.change_unit_label != null ? String(row.change_unit_label) : null,
      actor: typeof payload.actor_label === "string" ? payload.actor_label : "Owner",
      command: row.event_name != null ? String(row.event_name) : null,
      branch_label: row.branch_name != null ? String(row.branch_name) : null,
      recorded_at: String(row.happened_at),
    });
  }
  return out;
}

/** Table rows plus chronicle events so Open Seal still lists leading moments. */
export async function listOooMomentsWithChronicleFallback(
  vaultId: string,
  timelineId?: string,
): Promise<OooMoment[]> {
  const { mergeMomentsByRecordId } = await import("@/lib/ooo/echo-seals");
  const [table, events] = await Promise.all([
    listOooMoments(vaultId, timelineId),
    listMomentsFromChronicleEvents(vaultId, timelineId).catch(() => [] as OooMoment[]),
  ]);
  return mergeMomentsByRecordId(table, events);
}

/** Chronicle frames from Rhino moments when ooo_events is still empty. */
export async function listMomentsChronicleFrames(projectId: string): Promise<PublicChronicleFrame[]> {
  const link = await getVaultLinkByProjectId(projectId);
  if (!link) return [];

  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];
  const moments = await listOooMoments(link.vault_id, undefined, admin);
  const frames = momentsToChronicleFrames(moments);
  return enrichFramesWithViewportPreviews(projectId, frames);
}

/** Ensure Rhino vault.id is linked to this Esi project when batch ingest includes vault_id. */
async function ensureVaultLinkForProject(
  userId: string,
  projectId: string,
  vaultId: string,
): Promise<void> {
  const trimmed = vaultId.trim();
  if (!trimmed) return;

  const byVault = await getVaultLinkByVaultId(trimmed);
  if (byVault) {
    if (byVault.owner_id === userId && byVault.esi_project_id !== projectId) {
      const admin = createSupabaseServiceRoleClient();
      await admin
        ?.from("ooo_vault_links")
        .update({ esi_project_id: projectId })
        .eq("vault_id", trimmed)
        .eq("owner_id", userId);
    }
    return;
  }

  const byProject = await getVaultLinkByProjectId(projectId);
  if (byProject) return;

  const admin = createSupabaseServiceRoleClient();
  if (!admin) return;

  await admin.from("ooo_vault_links").insert({
    vault_id: trimmed,
    esi_project_id: projectId,
    owner_id: userId,
  });
}

export async function ingestRhinoHistoryBatch(input: {
  projectId: string;
  userId: string;
  projectTitle?: string;
  vaultId?: string | null;
  rows: OooHistoryIngestRow[];
  ensureGenesis?: boolean;
}) {
  const { ensureProjectGenesisEvent } = await import("@/lib/db/ooo-chronicle");
  if (input.vaultId?.trim()) {
    await ensureVaultLinkForProject(input.userId, input.projectId, input.vaultId).catch(() => {});
  }
  if (input.ensureGenesis) {
    await ensureProjectGenesisEvent(
      input.projectId,
      input.userId,
      input.projectTitle ?? "Untitled vault",
    );
  }

  if (input.projectTitle?.trim()) {
    const { syncVaultProjectTitle } = await import("@/lib/db/ooo-vault-links");
    await syncVaultProjectTitle(input.userId, input.projectId, input.projectTitle).catch(() => {});
  }

  if (input.rows.length === 0) {
    return { inserted: 0, skipped: 0, ids: [] as string[] };
  }

  return ingestOooHistoryRows({
    projectId: input.projectId,
    userId: input.userId,
    rows: input.rows,
  });
}

export async function listUnifiedChronicleTimeline(
  projectId: string,
  limit = 64,
  branchName?: string | null,
): Promise<PublicChronicleFrame[]> {
  const [events, moments] = await Promise.all([
    listOooChronicleTimeline(projectId, limit, branchName),
    listMomentsChronicleFrames(projectId),
  ]);
  const byRecord = new Map<string, PublicChronicleFrame>();
  for (const frame of moments) {
    if (branchName && (frame.branchName || "main") !== branchName) continue;
    byRecord.set(frame.oooEventId || frame.stateId, frame);
  }
  for (const frame of events) {
    const key = frame.oooEventId || frame.stateId;
    const moment = byRecord.get(key);
    byRecord.set(key, moment ? {
      ...moment,
      ...frame,
      previewUrl: frame.previewUrl || moment.previewUrl,
      previewKind: frame.previewUrl ? frame.previewKind : moment.previewKind,
      modelUrl: frame.modelUrl || moment.modelUrl,
      modelRefs: frame.modelRefs?.length ? frame.modelRefs : moment.modelRefs,
    } : frame);
  }
  const merged = [...byRecord.values()].sort((a, b) =>
    a.createdAt.localeCompare(b.createdAt) || a.stateId.localeCompare(b.stateId));
  const visible = Number.isFinite(limit) ? merged.slice(-limit) : merged;
  return visible.map((frame, index) => ({
    ...frame, index: index + 1, isLatest: index === visible.length - 1,
  }));
}
