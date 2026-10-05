import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { seatContextForUser } from "@/lib/db/seat-memory";
import { shapeCopyAllowed } from "@/lib/teams/seat-allowance";

const MISSING = /geometry_training|training_allowed|shape_copy|relation|does not exist|schema cache|column/i;

export async function shapeCopyGate(userId: string): Promise<{ ok: true; teamId: string | null; enterpriseId: string | null } | { ok: false }> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return { ok: false };
  const { data: consent } = await admin
    .from("ooo_training_consent")
    .select("revoked_at, shape_copy")
    .eq("user_id", userId)
    .maybeSingle();
  const row = consent as { revoked_at?: string | null; shape_copy?: boolean | null } | null;
  const personAllows = Boolean(row) && !row?.revoked_at && row?.shape_copy === true;
  const ctx = await seatContextForUser(userId);
  const onOrgSeat = Boolean(ctx.teamId || ctx.enterpriseId);
  let orgAllows = false;
  if (ctx.enterpriseId) {
    const { data } = await admin
      .from("customer_enterprises")
      .select("training_allowed")
      .eq("id", ctx.enterpriseId)
      .maybeSingle();
    orgAllows = Boolean((data as { training_allowed?: boolean } | null)?.training_allowed);
  } else if (ctx.teamId) {
    const { data } = await admin
      .from("customer_teams")
      .select("training_allowed")
      .eq("id", ctx.teamId)
      .maybeSingle();
    orgAllows = Boolean((data as { training_allowed?: boolean } | null)?.training_allowed);
  }
  const gate = shapeCopyAllowed({ personAllows, onOrgSeat, orgAllows });
  if (!gate.ok) return { ok: false };
  return { ok: true, teamId: ctx.teamId, enterpriseId: ctx.enterpriseId };
}

export async function enqueueGeometryTrainingJob(input: {
  userId: string;
  sourceKey: string | null;
  contentHash: string | null;
  command: string | null;
  host: string | null;
  dimension: string | null;
  projectId: string | null;
  vaultId: string | null;
}): Promise<void> {
  if (!input.contentHash) return;
  const gate = await shapeCopyGate(input.userId);
  if (!gate.ok) return;
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return;
  const { error } = await admin.from("geometry_training_jobs").insert({
    user_id: input.userId,
    team_id: gate.teamId,
    enterprise_id: gate.enterpriseId,
    source_key: input.sourceKey,
    content_hash: input.contentHash,
    command: input.command,
    host: input.host,
    dimension: input.dimension,
    project_id: input.projectId,
    vault_id: input.vaultId,
    status: "pending",
  });
  if (error && !/duplicate|unique|23505/i.test(error.message) && !MISSING.test(error.message)) {
    console.error("[geometry-training]", error.message);
  }
}

export async function enqueueRecentShapeCopies(userId: string): Promise<void> {
  const gate = await shapeCopyGate(userId);
  if (!gate.ok) return;
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return;
  const { data, error } = await admin
    .from("doud_campus_geometry_builds")
    .select("source_key, content_hash, command, host, dimension, project_id, vault_id")
    .eq("user_id", userId)
    .not("content_hash", "is", null)
    .order("captured_at", { ascending: false })
    .limit(200);
  if (error || !data) return;
  for (const row of data as {
    source_key: string | null;
    content_hash: string | null;
    command: string | null;
    host: string | null;
    dimension: string | null;
    project_id: string | null;
    vault_id: string | null;
  }[]) {
    await enqueueGeometryTrainingJob({
      userId,
      sourceKey: row.source_key,
      contentHash: row.content_hash,
      command: row.command,
      host: row.host,
      dimension: row.dimension,
      projectId: row.project_id,
      vaultId: row.vault_id,
    });
  }
}

export async function deleteShapeCopiesForUser(userId: string): Promise<void> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return;
  await admin.from("geometry_training_jobs").delete().eq("user_id", userId);
  await admin.from("geometry_training_samples").delete().eq("user_id", userId);
}

export async function deleteShapeCopiesForEnterprise(enterpriseId: string): Promise<void> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return;
  await admin.from("geometry_training_jobs").delete().eq("enterprise_id", enterpriseId);
  await admin.from("geometry_training_samples").delete().eq("enterprise_id", enterpriseId);
}

export async function deleteShapeCopiesForTeam(teamId: string): Promise<void> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return;
  await admin.from("geometry_training_jobs").delete().eq("team_id", teamId);
  await admin.from("geometry_training_samples").delete().eq("team_id", teamId);
}

export async function deleteShapeCopiesForProject(projectId: string): Promise<void> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return;
  await admin.from("geometry_training_jobs").delete().eq("project_id", projectId);
  await admin.from("geometry_training_samples").delete().eq("project_id", projectId);
}
