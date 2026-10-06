import { geometryBuildRecord, type GeometryIndexDraft } from "@/lib/doud-campus/geometry-index";
import { enqueueGeometryTrainingJob } from "@/lib/db/geometry-training";
import { recordSeatMemory, seatContextForUser } from "@/lib/db/seat-memory";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { isCiphertext } from "@/lib/teams/seat-allowance";

function sourceKeyOf(raw: string | null | undefined): string | null {
  if (typeof raw !== "string") return null;
  const value = raw.trim();
  if (!value || value.length > 160 || isCiphertext(value)) return null;
  return value;
}

/**
 * One geometry index row and one doud memory row for a build.
 * A missing seat, or a memory refusal, does not drop the index.
 * Overage billing stays inside recordSeatMemory and only runs when seats > 0.
 * Memory is not inserted a second time by the caller.
 * After the index write, refresh geometry intelligence for this user
 * and, when set, this team and company. Training stays off.
 */
export async function recordCampusGeometryBuild(input: {
  userId: string;
  draft: GeometryIndexDraft;
  sourceKey?: string | null;
}): Promise<void> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin || !input.userId) return;
  const ctx = await seatContextForUser(input.userId);
  const record = geometryBuildRecord(input.draft, {
    teamId: ctx.teamId,
    enterpriseId: ctx.enterpriseId,
  });
  const sourceKey = sourceKeyOf(input.sourceKey);

  const memory = await recordSeatMemory({
    userId: input.userId,
    surface: "doud",
    action: "build",
    projectId: record.projectId,
    byteSize: record.byteSize,
    sourceKey,
  }).catch((err: unknown) => {
    const message = err instanceof Error ? err.message : "memory failed";
    return { ok: false as const, message };
  });
  if (!memory.ok) {
    console.error("[doud-campus/geometry] memory", memory.message);
  }

  const row: Record<string, unknown> = {
    user_id: input.userId,
    team_id: record.teamId,
    enterprise_id: record.enterpriseId,
    kind: record.kind,
    host: record.host,
    dimension: record.dimension,
    command: record.command,
    vault_id: record.vaultId,
    project_id: record.projectId,
    content_hash: record.contentHash,
    object_count: record.objectCount,
    byte_size: record.byteSize,
  };
  if (sourceKey) row.source_key = sourceKey;

  const { error } = await admin.from("doud_campus_geometry_builds").insert(row);
  const duplicate = Boolean(error && /duplicate key|unique constraint|23505/i.test(error.message));
  if (!error || duplicate) {
    await enqueueGeometryTrainingJob({
      userId: input.userId,
      sourceKey,
      contentHash: record.contentHash,
      command: record.command,
      host: record.host,
      dimension: record.dimension,
      projectId: record.projectId,
      vaultId: record.vaultId,
    }).catch(() => undefined);
  }

  if (error && !duplicate) {
    if (!/doud_campus_geometry_builds|relation|does not exist|schema cache/i.test(error.message)) {
      console.error("[doud-campus/geometry]", error.message);
    }
    return;
  }

  const { error: intelError } = await admin.rpc("refresh_doud_geometry_intelligence", {
    p_user_id: input.userId,
    p_team_id: record.teamId,
    p_enterprise_id: record.enterpriseId,
  });
  if (!intelError) return;
  if (/refresh_doud_geometry_intelligence|does not exist|schema cache|PGRST202|42883/i.test(intelError.message)) {
    return;
  }
  console.error("[doud-campus/geometry-intelligence]", intelError.message);
}
