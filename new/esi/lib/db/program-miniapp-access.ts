import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { isEmailAdmin } from "@/lib/auth/require-admin";
import { isSchedulerHost } from "@/lib/beta/host-calendar";
import {
  getProgramMiniapp,
  PROGRAM_MINIAPPS,
  type ProgramMiniapp,
} from "@/lib/beta/program-miniapps";
import { listHeadLeads } from "@/lib/db/head-lead-payouts";

export type ProgramMiniappGrant = {
  id: string;
  miniapp_id: string;
  email: string;
  note: string | null;
  created_at: string;
};

function requireAdminClient() {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");
  return admin;
}

function isMissingTable(message: string): boolean {
  return /program_miniapp_grants|relation|does not exist/i.test(message);
}

export async function listMiniappGrants(
  miniappId?: string,
): Promise<ProgramMiniappGrant[]> {
  const admin = requireAdminClient();
  let q = admin.from("program_miniapp_grants").select("*").order("created_at", {
    ascending: false,
  });
  if (miniappId) q = q.eq("miniapp_id", miniappId);
  const { data, error } = await q;
  if (error) {
    if (isMissingTable(error.message)) return [];
    throw new Error(error.message);
  }
  return ((data ?? []) as Record<string, unknown>[]).map((row) => ({
    id: String(row.id),
    miniapp_id: String(row.miniapp_id),
    email: String(row.email).toLowerCase(),
    note: row.note ? String(row.note) : null,
    created_at: String(row.created_at),
  }));
}

export async function addMiniappGrant(
  miniappId: string,
  email: string,
  actorId: string | null,
  note?: string | null,
): Promise<ProgramMiniappGrant> {
  const app = getProgramMiniapp(miniappId);
  if (!app) throw new Error(`Unknown miniapp: ${miniappId}`);
  if (app.visibility === "public") {
    throw new Error("Public miniapps do not need grants");
  }

  const admin = requireAdminClient();
  const normalized = email.trim().toLowerCase();
  if (!normalized.includes("@")) throw new Error("Valid email required");

  const { data, error } = await admin
    .from("program_miniapp_grants")
    .upsert(
      {
        miniapp_id: miniappId,
        email: normalized,
        note: note?.trim().slice(0, 500) || null,
        created_by: actorId,
      },
      { onConflict: "miniapp_id,email" },
    )
    .select("*")
    .single();

  if (error) throw new Error(error.message);
  return {
    id: String((data as Record<string, unknown>).id),
    miniapp_id: String((data as Record<string, unknown>).miniapp_id),
    email: String((data as Record<string, unknown>).email).toLowerCase(),
    note: (data as Record<string, unknown>).note
      ? String((data as Record<string, unknown>).note)
      : null,
    created_at: String((data as Record<string, unknown>).created_at),
  };
}

export async function removeMiniappGrant(id: string): Promise<void> {
  const admin = requireAdminClient();
  const { error } = await admin.from("program_miniapp_grants").delete().eq("id", id);
  if (error) throw new Error(error.message);
}

async function emailOnAllowlist(miniappId: string, email: string): Promise<boolean> {
  const admin = requireAdminClient();
  const { data, error } = await admin
    .from("program_miniapp_grants")
    .select("id")
    .eq("miniapp_id", miniappId)
    .eq("email", email.toLowerCase())
    .maybeSingle();
  if (error) {
    if (isMissingTable(error.message)) return false;
    throw new Error(error.message);
  }
  return Boolean(data);
}

async function isHeadLeadEmail(email: string): Promise<boolean> {
  try {
    const leads = await listHeadLeads();
    const lower = email.toLowerCase();
    return leads.some(
      (l) =>
        l.email.toLowerCase() === lower &&
        (l.status === "active" || l.status === "invited"),
    );
  } catch {
    return false;
  }
}

/**
 * Can this email open this miniapp?
 * Admins can open private + restricted (for support).
 */
export async function canAccessMiniapp(
  miniappId: string,
  email: string | null | undefined,
): Promise<{ allowed: boolean; reason: string; miniapp: ProgramMiniapp | null }> {
  const miniapp = getProgramMiniapp(miniappId) ?? null;
  if (!miniapp) {
    return { allowed: false, reason: "unknown_miniapp", miniapp: null };
  }

  if (miniapp.visibility === "public") {
    return { allowed: true, reason: "public", miniapp };
  }

  if (!email) {
    return { allowed: false, reason: "sign_in_required", miniapp };
  }

  const admin = await isEmailAdmin(email);
  if (admin) {
    return { allowed: true, reason: "admin", miniapp };
  }

  if (miniapp.visibility === "private") {
    return { allowed: false, reason: "admins_only", miniapp };
  }

  // restricted
  switch (miniapp.audience) {
    case "head_leads":
      if (await isHeadLeadEmail(email)) {
        return { allowed: true, reason: "head_lead", miniapp };
      }
      break;
    case "scheduler_hosts":
      if (isSchedulerHost(email)) {
        return { allowed: true, reason: "scheduler_host", miniapp };
      }
      break;
    case "allowlist":
      break;
    default:
      break;
  }

  if (await emailOnAllowlist(miniappId, email)) {
    return { allowed: true, reason: "allowlist", miniapp };
  }

  return { allowed: false, reason: "not_granted", miniapp };
}

export async function listAccessibleMiniapps(
  email: string | null | undefined,
): Promise<
  Array<ProgramMiniapp & { access_reason: string; allowed: boolean }>
> {
  const out: Array<ProgramMiniapp & { access_reason: string; allowed: boolean }> =
    [];
  for (const m of PROGRAM_MINIAPPS) {
    const r = await canAccessMiniapp(m.id, email);
    out.push({ ...m, allowed: r.allowed, access_reason: r.reason });
  }
  return out;
}
