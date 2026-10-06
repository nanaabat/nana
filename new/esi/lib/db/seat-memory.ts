import { billSeatOverage, pendingOverageCents } from "@/lib/billing/seat-overage";
import { assertTrainingIngestAllowed } from "@/lib/security/chronicle-ai-guardrails";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import {
  geometryInvoiceLine,
  isCiphertext,
  memoryEventDraft,
  meteredStorageBytes,
  seatPool,
  storageInvoiceLine,
  trainingSampleAllowed,
  type MemorySurface,
} from "@/lib/teams/seat-allowance";

export type SeatContext = {
  teamId: string | null;
  enterpriseId: string | null;
  seats: number;
  subscriptionId: string | null;
};

export async function seatContextForUser(userId: string): Promise<SeatContext> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return { teamId: null, enterpriseId: null, seats: 0, subscriptionId: null };
  const { data: member } = await admin
    .from("customer_team_members")
    .select("team_id")
    .eq("user_id", userId)
    .eq("status", "active")
    .limit(1)
    .maybeSingle();
  const teamId = (member as { team_id?: string } | null)?.team_id ?? null;
  if (!teamId) {
    const { data: companyMember } = await admin
      .from("customer_enterprise_members")
      .select("enterprise_id")
      .eq("user_id", userId)
      .limit(1)
      .maybeSingle();
    const enterpriseId = (companyMember as { enterprise_id?: string } | null)?.enterprise_id ?? null;
    if (!enterpriseId) return { teamId: null, enterpriseId: null, seats: 0, subscriptionId: null };
    const { data: company } = await admin
      .from("customer_enterprises")
      .select("seat_count, stripe_subscription_id")
      .eq("id", enterpriseId)
      .maybeSingle();
    const row = company as { seat_count?: number; stripe_subscription_id?: string | null } | null;
    return {
      teamId: null,
      enterpriseId,
      seats: Number(row?.seat_count ?? 0),
      subscriptionId: row?.stripe_subscription_id ?? null,
    };
  }
  const { data: team } = await admin
    .from("customer_teams")
    .select("enterprise_id, seat_count, stripe_subscription_id")
    .eq("id", teamId)
    .maybeSingle();
  const teamRow = team as {
    enterprise_id?: string | null;
    seat_count?: number;
    stripe_subscription_id?: string | null;
  } | null;
  const enterpriseId = teamRow?.enterprise_id ?? null;
  if (enterpriseId) {
    const { data: company } = await admin
      .from("customer_enterprises")
      .select("seat_count, stripe_subscription_id")
      .eq("id", enterpriseId)
      .maybeSingle();
    const row = company as { seat_count?: number; stripe_subscription_id?: string | null } | null;
    return {
      teamId,
      enterpriseId,
      seats: Number(row?.seat_count ?? 0),
      subscriptionId: row?.stripe_subscription_id ?? teamRow?.stripe_subscription_id ?? null,
    };
  }
  return {
    teamId,
    enterpriseId: null,
    seats: Number(teamRow?.seat_count ?? 0),
    subscriptionId: teamRow?.stripe_subscription_id ?? null,
  };
}

async function teamIdsFor(ctx: SeatContext): Promise<string[]> {
  if (!ctx.enterpriseId) return ctx.teamId ? [ctx.teamId] : [];
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return ctx.teamId ? [ctx.teamId] : [];
  const { data } = await admin.from("customer_teams").select("id").eq("enterprise_id", ctx.enterpriseId);
  const ids = ((data ?? []) as { id: string }[]).map((row) => row.id);
  if (ctx.teamId && !ids.includes(ctx.teamId)) ids.push(ctx.teamId);
  return ids;
}

async function usedBytes(ctx: SeatContext): Promise<number> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin || (!ctx.teamId && !ctx.enterpriseId)) return 0;
  const ids = await teamIdsFor(ctx);
  let vaults: { id: string; bytes: number }[] = [];
  if (ids.length) {
    const { data } = await admin.from("projects").select("id, storage_bytes").in("team_id", ids);
    vaults = ((data ?? []) as { id: string; storage_bytes: number | null }[]).map((row) => ({
      id: row.id,
      bytes: Number(row.storage_bytes || 0),
    }));
  }
  const query = admin.from("ooo_memory_events").select("surface, project_id, byte_size").limit(5000);
  const { data: memory } = ctx.enterpriseId
    ? await query.eq("enterprise_id", ctx.enterpriseId)
    : await query.eq("team_id", ctx.teamId);
  return meteredStorageBytes({
    vaults,
    memory: ((memory ?? []) as { surface: string; project_id: string | null; byte_size: number | null }[]).map(
      (row) => ({
        surface: row.surface,
        projectId: row.project_id,
        byteSize: row.byte_size,
      }),
    ),
  });
}

async function usedBuilds(ctx: SeatContext): Promise<number> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin || (!ctx.teamId && !ctx.enterpriseId)) return 0;
  const since = new Date();
  since.setUTCDate(1);
  since.setUTCHours(0, 0, 0, 0);
  const query = admin
    .from("ooo_memory_events")
    .select("id", { count: "exact", head: true })
    .eq("surface", "doud")
    .eq("action", "build")
    .gte("created_at", since.toISOString());
  const { count, error } = ctx.enterpriseId
    ? await query.eq("enterprise_id", ctx.enterpriseId)
    : await query.eq("team_id", ctx.teamId);
  const memoryBuilds = error ? 0 : count ?? 0;
  const ids = await teamIdsFor(ctx);
  if (!ids.length) return memoryBuilds;
  const { data: members, error: memberError } = await admin
    .from("customer_team_members")
    .select("user_id")
    .in("team_id", ids)
    .eq("status", "active");
  if (memberError) return memoryBuilds;
  const userIds = ((members ?? []) as { user_id: string | null }[])
    .map((row) => row.user_id)
    .filter((id): id is string => Boolean(id));
  if (!userIds.length) return memoryBuilds;
  const geometry = await admin
    .from("doud_campus_geometry_builds")
    .select("id", { count: "exact", head: true })
    .in("user_id", userIds)
    .gte("created_at", since.toISOString());
  if (geometry.error) return memoryBuilds;
  return Math.max(memoryBuilds, geometry.count ?? 0);
}

export async function recordSeatMemory(input: {
  userId: string;
  surface: string;
  action: string;
  projectId?: string | null;
  byteSize?: number | null;
  note?: string | null;
  training?: boolean;
  /** Idempotency key. The same key on a later request does not insert again. */
  sourceKey?: string | null;
}): Promise<{ ok: true } | { ok: false; message: string }> {
  const draft = memoryEventDraft(input);
  if (!draft.ok) return draft;
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return { ok: true };
  const ctx = await seatContextForUser(input.userId);
  const lines: {
    kind: "storage" | "geometry";
    units: number;
    cents: number;
    description: string;
  }[] = [];
  if (ctx.seats > 0 && draft.event.byteSize) {
    const storage = storageInvoiceLine({
      seats: ctx.seats,
      usedBytes: await usedBytes(ctx),
      addingBytes: draft.event.byteSize,
    });
    if (storage.cents > 0) {
      const gib = (storage.extraBytes / (1024 * 1024 * 1024)).toFixed(3);
      lines.push({
        kind: "storage",
        units: storage.extraBytes,
        cents: storage.cents,
        description: `Storage overage, ${gib} GiB`,
      });
    }
  }
  if (ctx.seats > 0 && draft.event.surface === "doud" && draft.event.action === "build") {
    const geometry = geometryInvoiceLine({ seats: ctx.seats, usedBuilds: await usedBuilds(ctx) });
    if (geometry.cents > 0) {
      lines.push({
        kind: "geometry",
        units: geometry.extraBuilds,
        cents: geometry.cents,
        description: "Geometry build overage, 1 build",
      });
    }
  }
  if (lines.length) {
    await billSeatOverage({
      subscriptionId: ctx.subscriptionId,
      enterpriseId: ctx.enterpriseId,
      teamId: ctx.teamId,
      lines,
    });
  }
  let training = false;
  if (input.training) {
    const { data: consent } = await admin
      .from("ooo_training_consent")
      .select("user_id, revoked_at")
      .eq("user_id", input.userId)
      .maybeSingle();
    const granted = Boolean(consent) && !(consent as { revoked_at?: string | null }).revoked_at;
    const ingest = assertTrainingIngestAllowed();
    const sample = trainingSampleAllowed({
      consent: granted,
      ingestEnabled: ingest.ok,
      note: input.note,
    });
    training = sample.ok;
  }
  const row: Record<string, unknown> = {
    user_id: input.userId,
    enterprise_id: ctx.enterpriseId,
    team_id: ctx.teamId,
    surface: draft.event.surface,
    action: draft.event.action,
    project_id: draft.event.projectId,
    byte_size: draft.event.byteSize,
    training,
  };
  const sourceKey = typeof input.sourceKey === "string" ? input.sourceKey.trim() : "";
  if (sourceKey && sourceKey.length <= 160 && !isCiphertext(sourceKey)) {
    row.source_key = sourceKey;
  }
  const { error } = await admin.from("ooo_memory_events").insert(row);
  if (error && /duplicate key|unique constraint|23505/i.test(error.message)) return { ok: true };
  if (error && /ooo_memory_events|relation|does not exist|schema cache/i.test(error.message)) return { ok: true };
  if (error) return { ok: false, message: error.message };
  return { ok: true };
}

export async function seatAllowanceForUser(userId: string): Promise<{
  doud: boolean;
  seats: number;
  storageBytes: number;
  storageUsed: number;
  geometryBuilds: number;
  geometryUsed: number;
  overagePendingCents: number;
}> {
  const ctx = await seatContextForUser(userId);
  const pool = seatPool(ctx.seats);
  const [storageUsed, geometryUsed, overagePending] = await Promise.all([
    usedBytes(ctx),
    usedBuilds(ctx),
    pendingOverageCents(ctx),
  ]);
  return {
    doud: ctx.seats > 0,
    seats: ctx.seats,
    storageBytes: pool.storageBytes,
    storageUsed,
    geometryBuilds: pool.geometryBuilds,
    geometryUsed,
    overagePendingCents: overagePending,
  };
}

export async function userHoldsTeamSeat(userId: string | null | undefined): Promise<boolean> {
  if (!userId) return false;
  const ctx = await seatContextForUser(userId);
  return ctx.seats > 0;
}

export type { MemorySurface };
