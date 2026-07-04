import { ingestOooHistoryRows, listOooChronicleTimeline } from "@/lib/db/ooo-chronicle";
import { getVaultLinkByProjectId, getVaultLinkByVaultId } from "@/lib/db/ooo-vault-links";
import { listOooMoments } from "@/lib/db/ooo-moments";
import type { PublicChronicleFrame } from "@/lib/db/public-chronicle";
import type { OooHistoryIngestRow } from "@/lib/ooo/chronicle-identity";
import type { OooMoment } from "@/types/ooo-moment";

function momentToIngestRow(moment: OooMoment, branchName?: string | null): OooHistoryIngestRow {
  const label =
    moment.label?.trim() ||
    (moment.command?.trim() ? `${moment.command}` : null) ||
    "History step";

  return {
    client_event_id: moment.record_id,
    event_kind: "action",
    event_name: moment.command?.trim() || "rhino_action",
    change_unit_label: label,
    branch_name: moment.branch_label ?? branchName ?? "main",
    source_tool: "rhino",
    actor_type: "human",
    happened_at: moment.recorded_at,
    payload: {
      actor_label: moment.actor?.trim() || "Owner",
      record_id: moment.record_id,
      timeline_id: moment.timeline_id,
      command: moment.command,
    },
  };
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
    };
  });
}

/** Chronicle frames from Rhino moments when ooo_events is still empty. */
export async function listMomentsChronicleFrames(projectId: string): Promise<PublicChronicleFrame[]> {
  const link = await getVaultLinkByProjectId(projectId);
  if (!link) return [];

  const moments = await listOooMoments(link.vault_id);
  return momentsToChronicleFrames(moments);
}

export async function ingestRhinoHistoryBatch(input: {
  projectId: string;
  userId: string;
  projectTitle?: string;
  rows: OooHistoryIngestRow[];
  ensureGenesis?: boolean;
}) {
  const { ensureProjectGenesisEvent } = await import("@/lib/db/ooo-chronicle");
  if (input.ensureGenesis) {
    await ensureProjectGenesisEvent(
      input.projectId,
      input.userId,
      input.projectTitle ?? "Untitled vault",
    );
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
  return listOooChronicleTimeline(projectId, limit, branchName);
}
