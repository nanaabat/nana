import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import type { FeatureRing, FeatureTravelStage } from "@/lib/db/feature-flags";

export type FeaturePromoteAuditRow = {
  id: string;
  flag_key: string;
  actor_email: string;
  actor_id: string | null;
  action: "feature_promote" | "feature_rollback";
  from_ring: string | null;
  to_ring: string | null;
  from_travel_stage: string | null;
  to_travel_stage: string | null;
  from_enabled: boolean | null;
  to_enabled: boolean | null;
  summary: string | null;
  note: string | null;
  created_at: string;
};

export type ReleasePromoteEvent = {
  id: string;
  deployment_uid: string | null;
  noted_by: string;
  note: string | null;
  created_at: string;
};

function requireAdminClient() {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");
  return admin;
}

function isMissingTable(message: string): boolean {
  return /feature_promote_audit|release_promote_events|relation|does not exist/i.test(
    message,
  );
}

function mapAudit(row: Record<string, unknown>): FeaturePromoteAuditRow {
  const action = String(row.action) as FeaturePromoteAuditRow["action"];
  return {
    id: String(row.id),
    flag_key: String(row.flag_key),
    actor_email: String(row.actor_email).toLowerCase(),
    actor_id: row.actor_id ? String(row.actor_id) : null,
    action:
      action === "feature_rollback" ? "feature_rollback" : "feature_promote",
    from_ring: row.from_ring != null ? String(row.from_ring) : null,
    to_ring: row.to_ring != null ? String(row.to_ring) : null,
    from_travel_stage:
      row.from_travel_stage != null ? String(row.from_travel_stage) : null,
    to_travel_stage:
      row.to_travel_stage != null ? String(row.to_travel_stage) : null,
    from_enabled:
      row.from_enabled === null || row.from_enabled === undefined
        ? null
        : Boolean(row.from_enabled),
    to_enabled:
      row.to_enabled === null || row.to_enabled === undefined
        ? null
        : Boolean(row.to_enabled),
    summary: row.summary != null ? String(row.summary) : null,
    note: row.note != null ? String(row.note) : null,
    created_at: String(row.created_at ?? ""),
  };
}

export async function listFeaturePromoteAudit(
  limit = 40,
  flagKey?: string,
): Promise<FeaturePromoteAuditRow[]> {
  const admin = requireAdminClient();
  let q = admin
    .from("feature_promote_audit")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(Math.min(Math.max(limit, 1), 100));
  if (flagKey) q = q.eq("flag_key", flagKey);
  const { data, error } = await q;
  if (error) {
    if (isMissingTable(error.message)) return [];
    throw new Error(error.message);
  }
  return ((data ?? []) as Record<string, unknown>[]).map(mapAudit);
}

export async function writeFeaturePromoteAudit(input: {
  flagKey: string;
  actorEmail: string;
  actorId: string | null;
  action: "feature_promote" | "feature_rollback";
  fromRing: FeatureRing;
  toRing: FeatureRing;
  fromTravel: FeatureTravelStage;
  toTravel: FeatureTravelStage;
  fromEnabled: boolean;
  toEnabled: boolean;
  summary: string;
  note?: string | null;
}): Promise<void> {
  const admin = requireAdminClient();
  const { error } = await admin.from("feature_promote_audit").insert({
    flag_key: input.flagKey,
    actor_email: input.actorEmail.trim().toLowerCase(),
    actor_id: input.actorId,
    action: input.action,
    from_ring: input.fromRing,
    to_ring: input.toRing,
    from_travel_stage: input.fromTravel,
    to_travel_stage: input.toTravel,
    from_enabled: input.fromEnabled,
    to_enabled: input.toEnabled,
    summary: input.summary.slice(0, 500),
    note: input.note?.trim().slice(0, 500) || null,
  });
  if (error) {
    if (isMissingTable(error.message)) {
      // Migration not applied yet — do not fail the promote itself.
      return;
    }
    throw new Error(error.message);
  }
}

export async function recordReleasePromoteEvent(input: {
  notedBy: string;
  deploymentUid?: string | null;
  note?: string | null;
}): Promise<ReleasePromoteEvent> {
  const admin = requireAdminClient();
  const { data, error } = await admin
    .from("release_promote_events")
    .insert({
      noted_by: input.notedBy.trim().toLowerCase(),
      deployment_uid: input.deploymentUid?.trim().slice(0, 120) || null,
      note: input.note?.trim().slice(0, 500) || null,
    })
    .select("*")
    .single();
  if (error) throw new Error(error.message);
  const row = data as Record<string, unknown>;
  return {
    id: String(row.id),
    deployment_uid: row.deployment_uid ? String(row.deployment_uid) : null,
    noted_by: String(row.noted_by).toLowerCase(),
    note: row.note ? String(row.note) : null,
    created_at: String(row.created_at ?? ""),
  };
}

export async function latestReleasePromoteEvent(): Promise<ReleasePromoteEvent | null> {
  const admin = requireAdminClient();
  const { data, error } = await admin
    .from("release_promote_events")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) {
    if (isMissingTable(error.message)) return null;
    throw new Error(error.message);
  }
  if (!data) return null;
  const row = data as Record<string, unknown>;
  return {
    id: String(row.id),
    deployment_uid: row.deployment_uid ? String(row.deployment_uid) : null,
    noted_by: String(row.noted_by).toLowerCase(),
    note: row.note ? String(row.note) : null,
    created_at: String(row.created_at ?? ""),
  };
}
