import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { TEMP_ENGINEER_AGREEMENT } from "@/lib/legal/beta-program-agreements";

export type TempEngineerStatus = "invited" | "active" | "terminated";

export type TempEngineerAccessRow = {
  id: string;
  name: string;
  email: string;
  user_id: string | null;
  status: TempEngineerStatus;
  agreement_sign_token: string | null;
  agreement_email_sent_at: string | null;
  agreement_signed_at: string | null;
  agreement_version: string | null;
  agreement_signed_ip: string | null;
  agreement_signed_user_agent: string | null;
  access_start_at: string | null;
  access_end_at: string | null;
  systems_in_scope: string;
  scope_notes: string | null;
  compensation_summary: string;
  github_username: string | null;
  github_provisioned_at: string | null;
  docs_access_granted_at: string | null;
  ooo_models_granted_at: string | null;
  admin_note: string | null;
  invited_by: string | null;
  terminated_at: string | null;
  terminated_by: string | null;
  terminate_reason: string | null;
  created_at: string;
  updated_at: string;
};

function mapRow(row: Record<string, unknown>): TempEngineerAccessRow {
  return {
    id: String(row.id),
    name: String(row.name ?? ""),
    email: String(row.email ?? "").toLowerCase(),
    user_id: (row.user_id as string | null) ?? null,
    status: String(row.status ?? "invited") as TempEngineerStatus,
    agreement_sign_token: (row.agreement_sign_token as string | null) ?? null,
    agreement_email_sent_at: (row.agreement_email_sent_at as string | null) ?? null,
    agreement_signed_at: (row.agreement_signed_at as string | null) ?? null,
    agreement_version: (row.agreement_version as string | null) ?? null,
    agreement_signed_ip: (row.agreement_signed_ip as string | null) ?? null,
    agreement_signed_user_agent: (row.agreement_signed_user_agent as string | null) ?? null,
    access_start_at: (row.access_start_at as string | null) ?? null,
    access_end_at: (row.access_end_at as string | null) ?? null,
    systems_in_scope: String(
      row.systems_in_scope ??
        "GitHub, OOO models, and product documents as authorized by Esi.",
    ),
    scope_notes: (row.scope_notes as string | null) ?? null,
    compensation_summary: String(row.compensation_summary ?? "Unpaid / limited voluntary assistance"),
    github_username: (row.github_username as string | null) ?? null,
    github_provisioned_at: (row.github_provisioned_at as string | null) ?? null,
    docs_access_granted_at: (row.docs_access_granted_at as string | null) ?? null,
    ooo_models_granted_at: (row.ooo_models_granted_at as string | null) ?? null,
    admin_note: (row.admin_note as string | null) ?? null,
    invited_by: (row.invited_by as string | null) ?? null,
    terminated_at: (row.terminated_at as string | null) ?? null,
    terminated_by: (row.terminated_by as string | null) ?? null,
    terminate_reason: (row.terminate_reason as string | null) ?? null,
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

function isMissingRelation(message: string): boolean {
  return /temporary_engineer_access|relation|does not exist|could not find the table/i.test(
    message,
  );
}

/** True when signed, not terminated, and inside the access window (if set). */
export function isTempEngineerAccessLive(row: TempEngineerAccessRow, now = new Date()): boolean {
  if (row.status !== "active") return false;
  if (!row.agreement_signed_at) return false;
  if (row.access_start_at && new Date(row.access_start_at) > now) return false;
  if (row.access_end_at && new Date(row.access_end_at) < now) return false;
  return true;
}

export async function listTempEngineerAccess(params?: {
  limit?: number;
  status?: TempEngineerStatus;
}): Promise<TempEngineerAccessRow[]> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];

  let query = admin
    .from("temporary_engineer_access")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(Math.min(Math.max(params?.limit ?? 100, 1), 500));

  if (params?.status) {
    query = query.eq("status", params.status);
  }

  const { data, error } = await query;
  if (error || !data) {
    if (error && !isMissingRelation(error.message)) {
      console.error("[temp-engineer] list", error.message);
    }
    return [];
  }
  return (data as Record<string, unknown>[]).map(mapRow);
}

export async function getTempEngineerById(id: string): Promise<TempEngineerAccessRow | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin || !id.trim()) return null;
  const { data, error } = await admin
    .from("temporary_engineer_access")
    .select("*")
    .eq("id", id.trim())
    .maybeSingle();
  if (error || !data) return null;
  return mapRow(data as Record<string, unknown>);
}

export async function getTempEngineerBySignToken(
  token: string,
): Promise<TempEngineerAccessRow | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin || !token.trim()) return null;
  const { data, error } = await admin
    .from("temporary_engineer_access")
    .select("*")
    .eq("agreement_sign_token", token.trim())
    .maybeSingle();
  if (error || !data) return null;
  return mapRow(data as Record<string, unknown>);
}

export async function getOpenTempEngineerByEmail(
  email: string,
): Promise<TempEngineerAccessRow | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;
  const normalized = email.trim().toLowerCase();
  if (!normalized) return null;
  const { data, error } = await admin
    .from("temporary_engineer_access")
    .select("*")
    .eq("email", normalized)
    .in("status", ["invited", "active"])
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error || !data) return null;
  return mapRow(data as Record<string, unknown>);
}

/** Latest row for portal messaging (includes terminated). */
export async function getLatestTempEngineerByEmail(
  email: string,
): Promise<TempEngineerAccessRow | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;
  const normalized = email.trim().toLowerCase();
  if (!normalized) return null;
  const { data, error } = await admin
    .from("temporary_engineer_access")
    .select("*")
    .eq("email", normalized)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error || !data) return null;
  return mapRow(data as Record<string, unknown>);
}

export async function inviteTempEngineer(params: {
  name: string;
  email: string;
  invitedBy: string;
  accessStartAt?: string | null;
  accessEndAt?: string | null;
  systemsInScope?: string | null;
  scopeNotes?: string | null;
  compensationSummary?: string | null;
  githubUsername?: string | null;
  adminNote?: string | null;
}): Promise<
  | { ok: true; row: TempEngineerAccessRow; signToken: string; created: boolean }
  | {
      ok: false;
      reason: "not_configured" | "db_error" | "already_active" | "validation";
      detail?: string;
    }
> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return { ok: false, reason: "not_configured" };

  const name = params.name.trim();
  const email = params.email.trim().toLowerCase();
  if (!name || !email.includes("@")) {
    return { ok: false, reason: "validation", detail: "name and valid email required" };
  }

  const existing = await getOpenTempEngineerByEmail(email);
  if (existing?.status === "active") {
    return { ok: false, reason: "already_active", detail: "Engineer already has active access" };
  }

  const token = crypto.randomUUID();
  const now = new Date().toISOString();
  const patch = {
    name,
    systems_in_scope:
      params.systemsInScope?.trim() ||
      "GitHub, OOO models, and product documents as authorized by Esi.",
    scope_notes: params.scopeNotes?.trim() || null,
    compensation_summary:
      params.compensationSummary?.trim() || "Unpaid / limited voluntary assistance",
    github_username: params.githubUsername?.trim().replace(/^@/, "") || null,
    admin_note: params.adminNote?.trim() || null,
    access_start_at: params.accessStartAt?.trim() || null,
    access_end_at: params.accessEndAt?.trim() || null,
    agreement_sign_token: token,
    agreement_email_sent_at: now,
    invited_by: params.invitedBy.trim().toLowerCase() || null,
    updated_at: now,
  };

  if (existing?.status === "invited") {
    const { data, error } = await admin
      .from("temporary_engineer_access")
      .update(patch)
      .eq("id", existing.id)
      .eq("status", "invited")
      .select("*")
      .maybeSingle();
    if (error || !data) {
      return { ok: false, reason: "db_error", detail: error?.message ?? "update_failed" };
    }
    return { ok: true, row: mapRow(data as Record<string, unknown>), signToken: token, created: false };
  }

  const { data, error } = await admin
    .from("temporary_engineer_access")
    .insert({
      ...patch,
      email,
      status: "invited",
    })
    .select("*")
    .maybeSingle();

  if (error || !data) {
    return { ok: false, reason: "db_error", detail: error?.message ?? "insert_failed" };
  }
  return { ok: true, row: mapRow(data as Record<string, unknown>), signToken: token, created: true };
}

export async function markTempEngineerSigned(params: {
  token: string;
  userId: string;
  email: string;
  agreementVersion?: string | null;
  ip?: string | null;
  userAgent?: string | null;
}): Promise<
  | { ok: true; row: TempEngineerAccessRow; already_signed?: boolean }
  | {
      ok: false;
      reason:
        | "not_found"
        | "email_mismatch"
        | "terminated"
        | "not_configured"
        | "db_error";
      detail?: string;
    }
> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return { ok: false, reason: "not_configured" };

  const existing = await getTempEngineerBySignToken(params.token);
  if (!existing) {
    // Already signed: allow idempotent success if open active row matches email.
    const open = await getOpenTempEngineerByEmail(params.email);
    if (open?.status === "active" && open.agreement_signed_at) {
      return { ok: true, row: open, already_signed: true };
    }
    return { ok: false, reason: "not_found" };
  }

  if (existing.status === "terminated") {
    return { ok: false, reason: "terminated" };
  }
  if (existing.email !== params.email.trim().toLowerCase()) {
    return { ok: false, reason: "email_mismatch", detail: "Sign in with the invited email" };
  }
  if (existing.status === "active" && existing.agreement_signed_at) {
    return { ok: true, row: existing, already_signed: true };
  }

  const now = new Date().toISOString();
  const { data, error } = await admin
    .from("temporary_engineer_access")
    .update({
      status: "active",
      user_id: params.userId,
      agreement_signed_at: now,
      agreement_version: params.agreementVersion?.trim() || TEMP_ENGINEER_AGREEMENT.version,
      agreement_signed_ip: params.ip?.trim() || null,
      agreement_signed_user_agent: params.userAgent?.trim().slice(0, 512) || null,
      agreement_sign_token: null,
      access_start_at: existing.access_start_at || now,
      updated_at: now,
    })
    .eq("id", existing.id)
    .eq("status", "invited")
    .select("*")
    .maybeSingle();

  if (error) return { ok: false, reason: "db_error", detail: error.message };
  if (!data) return { ok: false, reason: "not_found", detail: "Could not mark signed" };
  return { ok: true, row: mapRow(data as Record<string, unknown>) };
}

export async function terminateTempEngineer(params: {
  id: string;
  terminatedBy: string;
  reason?: string | null;
}): Promise<
  | { ok: true; row: TempEngineerAccessRow }
  | { ok: false; reason: "not_found" | "already_terminated" | "not_configured" | "db_error"; detail?: string }
> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return { ok: false, reason: "not_configured" };

  const existing = await getTempEngineerById(params.id);
  if (!existing) return { ok: false, reason: "not_found" };
  if (existing.status === "terminated") {
    return { ok: false, reason: "already_terminated" };
  }

  const now = new Date().toISOString();
  const { data, error } = await admin
    .from("temporary_engineer_access")
    .update({
      status: "terminated",
      agreement_sign_token: null,
      terminated_at: now,
      terminated_by: params.terminatedBy.trim().toLowerCase() || null,
      terminate_reason: params.reason?.trim() || null,
      updated_at: now,
    })
    .eq("id", existing.id)
    .in("status", ["invited", "active"])
    .select("*")
    .maybeSingle();

  if (error) return { ok: false, reason: "db_error", detail: error.message };
  if (!data) return { ok: false, reason: "not_found" };
  return { ok: true, row: mapRow(data as Record<string, unknown>) };
}

export async function updateTempEngineerProvisioning(params: {
  id: string;
  githubProvisioned?: boolean;
  docsAccessGranted?: boolean;
  oooModelsGranted?: boolean;
  githubUsername?: string | null;
}): Promise<
  | { ok: true; row: TempEngineerAccessRow }
  | { ok: false; reason: "not_found" | "not_configured" | "db_error"; detail?: string }
> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return { ok: false, reason: "not_configured" };

  const existing = await getTempEngineerById(params.id);
  if (!existing) return { ok: false, reason: "not_found" };

  const now = new Date().toISOString();
  const patch: Record<string, unknown> = { updated_at: now };
  if (params.githubProvisioned === true) patch.github_provisioned_at = now;
  if (params.githubProvisioned === false) patch.github_provisioned_at = null;
  if (params.docsAccessGranted === true) patch.docs_access_granted_at = now;
  if (params.docsAccessGranted === false) patch.docs_access_granted_at = null;
  if (params.oooModelsGranted === true) patch.ooo_models_granted_at = now;
  if (params.oooModelsGranted === false) patch.ooo_models_granted_at = null;
  if (params.githubUsername !== undefined) {
    patch.github_username = params.githubUsername?.trim().replace(/^@/, "") || null;
  }

  const { data, error } = await admin
    .from("temporary_engineer_access")
    .update(patch)
    .eq("id", existing.id)
    .select("*")
    .maybeSingle();

  if (error) return { ok: false, reason: "db_error", detail: error.message };
  if (!data) return { ok: false, reason: "not_found" };
  return { ok: true, row: mapRow(data as Record<string, unknown>) };
}
