import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { isPoolInviteCode } from "@/lib/db/invite-codes";
import { sendHeadLeadRecruitInviteEmail } from "@/lib/email/send-head-lead-recruit-invite-email";
import { isResendConfigured } from "@/lib/email/resend";

export type LeadInviteCodeRow = {
  id: string;
  code: string;
  cohort_id: string | null;
  assigned_email: string | null;
  assigned_at: string | null;
  assigned_by_lead_id: string | null;
  redeemed_by: string | null;
  redeemed_at: string | null;
  revoked_at: string | null;
  created_at: string;
};

function mapInvite(row: Record<string, unknown>): LeadInviteCodeRow {
  return {
    id: String(row.id),
    code: String(row.code),
    cohort_id: row.cohort_id ? String(row.cohort_id) : null,
    assigned_email: row.assigned_email ? String(row.assigned_email).toLowerCase() : null,
    assigned_at: row.assigned_at ? String(row.assigned_at) : null,
    assigned_by_lead_id: row.assigned_by_lead_id ? String(row.assigned_by_lead_id) : null,
    redeemed_by: row.redeemed_by ? String(row.redeemed_by) : null,
    redeemed_at: row.redeemed_at ? String(row.redeemed_at) : null,
    revoked_at: row.revoked_at ? String(row.revoked_at) : null,
    created_at: String(row.created_at),
  };
}

export async function listLeadCohortInvites(cohortId: string): Promise<{
  available: number;
  assigned: LeadInviteCodeRow[];
  redeemed: number;
  revoked: number;
  total: number;
}> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) {
    return { available: 0, assigned: [], redeemed: 0, revoked: 0, total: 0 };
  }

  const cohort = cohortId.trim().toUpperCase();
  const { data, error } = await admin
    .from("invite_codes")
    .select("*")
    .eq("cohort_id", cohort)
    .order("created_at", { ascending: true });

  if (error) {
    console.error("[lead-invites] list", error.message);
    return { available: 0, assigned: [], redeemed: 0, revoked: 0, total: 0 };
  }

  const rows = ((data ?? []) as Record<string, unknown>[])
    .map(mapInvite)
    .filter((r) => isPoolInviteCode(r.code));

  const available = rows.filter(
    (r) => !r.revoked_at && !r.redeemed_by && !r.assigned_email,
  ).length;
  const assigned = rows.filter((r) => Boolean(r.assigned_email) && !r.revoked_at);
  const redeemed = rows.filter((r) => Boolean(r.redeemed_by)).length;
  const revoked = rows.filter((r) => Boolean(r.revoked_at)).length;

  return {
    available,
    assigned,
    redeemed,
    revoked,
    total: rows.length,
  };
}

/**
 * Claim one unused cohort code, assign to recruit email, email checkout link.
 * Does not dump the full pool to the lead.
 */
export async function sendInviteToRecruit(params: {
  leadId: string;
  cohortId: string;
  leadName: string;
  recruitEmail: string;
  recruitName?: string | null;
}): Promise<
  | { ok: true; invite: LeadInviteCodeRow; email_id: string | null; already?: boolean }
  | {
      ok: false;
      reason:
        | "not_configured"
        | "invalid_email"
        | "no_codes"
        | "email_failed"
        | "db_error";
      detail?: string;
    }
> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return { ok: false, reason: "not_configured" };

  const email = params.recruitEmail.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false, reason: "invalid_email" };
  }

  const cohort = params.cohortId.trim().toUpperCase();

  // Re-send if already assigned to this email in this cohort (not revoked / not redeemed).
  const { data: existing } = await admin
    .from("invite_codes")
    .select("*")
    .eq("cohort_id", cohort)
    .eq("assigned_email", email)
    .is("revoked_at", null)
    .is("redeemed_by", null)
    .maybeSingle();

  if (existing) {
    const invite = mapInvite(existing as Record<string, unknown>);
    if (!isResendConfigured()) {
      return { ok: true, invite, email_id: null, already: true };
    }
    const emailed = await sendHeadLeadRecruitInviteEmail({
      to: email,
      recruitName: params.recruitName,
      leadName: params.leadName,
      inviteCode: invite.code,
      cohortId: cohort,
    });
    if (!emailed.ok) {
      return { ok: false, reason: "email_failed", detail: emailed.detail ?? emailed.reason };
    }
    return { ok: true, invite, email_id: emailed.id, already: true };
  }

  // Pick first available pool code.
  const { data: pool, error: poolErr } = await admin
    .from("invite_codes")
    .select("*")
    .eq("cohort_id", cohort)
    .eq("complimentary", false)
    .eq("reusable", false)
    .is("redeemed_by", null)
    .is("revoked_at", null)
    .is("assigned_email", null)
    .order("created_at", { ascending: true })
    .limit(40);

  if (poolErr) return { ok: false, reason: "db_error", detail: poolErr.message };

  const candidate = ((pool ?? []) as Record<string, unknown>[]).find((row) =>
    isPoolInviteCode(String(row.code ?? "")),
  );
  if (!candidate) return { ok: false, reason: "no_codes" };

  const now = new Date().toISOString();
  const { data: claimed, error: claimErr } = await admin
    .from("invite_codes")
    .update({
      assigned_email: email,
      assigned_at: now,
      assigned_by_lead_id: params.leadId === "allowlist" ? null : params.leadId,
      note: `Sent by Head Lead to ${email}`,
    })
    .eq("id", String(candidate.id))
    .is("assigned_email", null)
    .is("redeemed_by", null)
    .is("revoked_at", null)
    .select("*")
    .maybeSingle();

  if (claimErr) return { ok: false, reason: "db_error", detail: claimErr.message };
  if (!claimed) {
    // Race — retry once via recursion would be risky; surface no_codes-ish.
    return { ok: false, reason: "no_codes", detail: "claim_race" };
  }

  const invite = mapInvite(claimed as Record<string, unknown>);

  if (!isResendConfigured()) {
    // Roll back assignment so lead can retry when email is configured.
    await admin
      .from("invite_codes")
      .update({
        assigned_email: null,
        assigned_at: null,
        assigned_by_lead_id: null,
        note: null,
      })
      .eq("id", invite.id);
    return { ok: false, reason: "not_configured" };
  }

  const emailed = await sendHeadLeadRecruitInviteEmail({
    to: email,
    recruitName: params.recruitName,
    leadName: params.leadName,
    inviteCode: invite.code,
    cohortId: cohort,
  });

  if (!emailed.ok) {
    await admin
      .from("invite_codes")
      .update({
        assigned_email: null,
        assigned_at: null,
        assigned_by_lead_id: null,
        note: null,
      })
      .eq("id", invite.id);
    return { ok: false, reason: "email_failed", detail: emailed.detail ?? emailed.reason };
  }

  return { ok: true, invite, email_id: emailed.id };
}

export async function revokeInviteCode(params: {
  inviteId: string;
  cohortId?: string | null;
  leadId?: string | null;
}): Promise<
  | { ok: true; invite: LeadInviteCodeRow }
  | { ok: false; reason: "not_found" | "already_redeemed" | "not_configured" | "db_error"; detail?: string }
> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return { ok: false, reason: "not_configured" };

  const { data: row, error } = await admin
    .from("invite_codes")
    .select("*")
    .eq("id", params.inviteId)
    .maybeSingle();

  if (error) return { ok: false, reason: "db_error", detail: error.message };
  if (!row) return { ok: false, reason: "not_found" };

  const invite = mapInvite(row as Record<string, unknown>);
  if (params.cohortId && invite.cohort_id?.toUpperCase() !== params.cohortId.toUpperCase()) {
    return { ok: false, reason: "not_found" };
  }
  if (params.leadId && params.leadId !== "allowlist" && invite.assigned_by_lead_id && invite.assigned_by_lead_id !== params.leadId) {
    return { ok: false, reason: "not_found" };
  }
  if (invite.redeemed_by) return { ok: false, reason: "already_redeemed" };

  const now = new Date().toISOString();
  const { data: updated, error: updErr } = await admin
    .from("invite_codes")
    .update({ revoked_at: now })
    .eq("id", invite.id)
    .is("redeemed_by", null)
    .select("*")
    .maybeSingle();

  if (updErr) return { ok: false, reason: "db_error", detail: updErr.message };
  if (!updated) return { ok: false, reason: "not_found" };
  return { ok: true, invite: mapInvite(updated as Record<string, unknown>) };
}

/** Admin: revoke all unused (unredeemed) codes in a cohort. */
export async function revokeUnusedCohortCodes(cohortId: string): Promise<{
  ok: true;
  revoked: number;
} | { ok: false; reason: "not_configured" | "db_error"; detail?: string }> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return { ok: false, reason: "not_configured" };

  const now = new Date().toISOString();
  const { data, error } = await admin
    .from("invite_codes")
    .update({ revoked_at: now })
    .eq("cohort_id", cohortId.trim().toUpperCase())
    .is("redeemed_by", null)
    .is("revoked_at", null)
    .select("id");

  if (error) return { ok: false, reason: "db_error", detail: error.message };
  return { ok: true, revoked: data?.length ?? 0 };
}
