import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import {
  HEAD_LEAD_CODE_BATCH_SIZE,
  HEAD_LEAD_SEATS,
  listHeadLeadCohortIds,
} from "@/lib/beta/head-lead-program";
import {
  createHeadLead,
  type HeadBetaLead,
  type HeadLeadPayoutPolicy,
} from "@/lib/db/head-lead-payouts";
import { seedInviteCodesForCohort } from "@/lib/db/invite-codes";

export type HeadLeadApplicationStatus = "pending" | "reviewing" | "accepted" | "declined";

export type HeadLeadApplicationInsert = {
  name: string;
  email: string;
  cityTimezone?: string;
  portfolioUrl?: string;
  whyYou: string;
  networks: string;
  commitSixMonths: boolean;
  understandCompAfterCommit: boolean;
  screeningBookingId?: string | null;
  screeningStartsAt?: string | null;
  screeningHostEmail?: string | null;
};

export type HeadLeadApplicationRow = {
  id: string;
  name: string;
  email: string;
  city_timezone: string | null;
  portfolio_url: string | null;
  why_you: string;
  networks: string;
  commit_six_months: boolean;
  understand_comp_after_commit: boolean;
  status: HeadLeadApplicationStatus;
  admin_note: string | null;
  screening_booking_id: string | null;
  screening_starts_at: string | null;
  screening_host_email: string | null;
  head_beta_lead_id: string | null;
  processed_at: string | null;
  processed_by: string | null;
  invite_codes_seeded: number;
  agreement_email_sent_at: string | null;
  decline_email_sent_at: string | null;
  created_at: string;
  updated_at: string;
};

function mapApplication(row: Record<string, unknown>): HeadLeadApplicationRow {
  return {
    id: String(row.id),
    name: String(row.name ?? ""),
    email: String(row.email ?? "").toLowerCase(),
    city_timezone: (row.city_timezone as string | null) ?? null,
    portfolio_url: (row.portfolio_url as string | null) ?? null,
    why_you: String(row.why_you ?? ""),
    networks: String(row.networks ?? ""),
    commit_six_months: Boolean(row.commit_six_months),
    understand_comp_after_commit: Boolean(row.understand_comp_after_commit),
    status: String(row.status ?? "pending") as HeadLeadApplicationStatus,
    admin_note: (row.admin_note as string | null) ?? null,
    screening_booking_id: (row.screening_booking_id as string | null) ?? null,
    screening_starts_at: (row.screening_starts_at as string | null) ?? null,
    screening_host_email: (row.screening_host_email as string | null) ?? null,
    head_beta_lead_id: (row.head_beta_lead_id as string | null) ?? null,
    processed_at: (row.processed_at as string | null) ?? null,
    processed_by: (row.processed_by as string | null) ?? null,
    invite_codes_seeded: Number(row.invite_codes_seeded ?? 0),
    agreement_email_sent_at: (row.agreement_email_sent_at as string | null) ?? null,
    decline_email_sent_at: (row.decline_email_sent_at as string | null) ?? null,
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

export async function insertHeadLeadApplication(input: HeadLeadApplicationInsert) {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return { ok: false as const, reason: "not_configured" as const };

  const fullRow = {
    name: input.name,
    email: input.email.toLowerCase(),
    city_timezone: input.cityTimezone?.trim() || null,
    portfolio_url: input.portfolioUrl?.trim() || null,
    why_you: input.whyYou,
    networks: input.networks,
    commit_six_months: input.commitSixMonths,
    understand_comp_after_commit: input.understandCompAfterCommit,
    status: "pending",
    screening_booking_id: input.screeningBookingId ?? null,
    screening_starts_at: input.screeningStartsAt ?? null,
    screening_host_email: input.screeningHostEmail?.trim().toLowerCase() || null,
  };

  const { data, error } = await admin
    .from("head_lead_applications")
    .insert(fullRow)
    .select("id")
    .single();

  if (!error) {
    return { ok: true as const, id: data.id as string };
  }

  // Pre-migration: screening columns missing — insert without them.
  if (/screening_|column|does not exist/i.test(error.message)) {
    const { data: lean, error: leanErr } = await admin
      .from("head_lead_applications")
      .insert({
        name: fullRow.name,
        email: fullRow.email,
        city_timezone: fullRow.city_timezone,
        portfolio_url: fullRow.portfolio_url,
        why_you: fullRow.why_you,
        networks: fullRow.networks,
        commit_six_months: fullRow.commit_six_months,
        understand_comp_after_commit: fullRow.understand_comp_after_commit,
        status: "pending",
      })
      .select("id")
      .single();
    if (leanErr) {
      console.error("[head-lead-applications] insert", leanErr.message);
      return { ok: false as const, reason: "db_error" as const };
    }
    return { ok: true as const, id: lean.id as string };
  }

  console.error("[head-lead-applications] insert", error.message);
  return { ok: false as const, reason: "db_error" as const };
}

export async function getHeadLeadApplicationById(
  id: string,
): Promise<HeadLeadApplicationRow | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;

  const { data, error } = await admin
    .from("head_lead_applications")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error || !data) {
    if (error) console.error("[head-lead-applications] get", error.message);
    return null;
  }
  return mapApplication(data as Record<string, unknown>);
}

export async function markHeadLeadApplicationReviewing(params: {
  applicationId: string;
  adminUserId: string;
  note?: string | null;
}): Promise<
  | { ok: true; application: HeadLeadApplicationRow }
  | { ok: false; reason: "not_found" | "not_pending" | "not_configured" | "db_error"; detail?: string }
> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return { ok: false, reason: "not_configured" };

  const now = new Date().toISOString();
  const { data, error } = await admin
    .from("head_lead_applications")
    .update({
      status: "reviewing",
      admin_note: params.note?.trim() || null,
      updated_at: now,
    })
    .eq("id", params.applicationId)
    .eq("status", "pending")
    .select("*")
    .maybeSingle();

  if (error) return { ok: false, reason: "db_error", detail: error.message };
  if (!data) {
    const existing = await getHeadLeadApplicationById(params.applicationId);
    if (!existing) return { ok: false, reason: "not_found" };
    if (existing.status !== "pending") return { ok: false, reason: "not_pending" };
    return { ok: false, reason: "db_error", detail: "update_failed" };
  }
  return { ok: true, application: mapApplication(data as Record<string, unknown>) };
}

export async function markHeadLeadApplicationDeclined(params: {
  applicationId: string;
  adminUserId: string;
  note?: string | null;
  declineEmailSentAt?: string | null;
}): Promise<
  | { ok: true; application: HeadLeadApplicationRow }
  | { ok: false; reason: "not_found" | "already_processed" | "not_configured" | "db_error"; detail?: string }
> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return { ok: false, reason: "not_configured" };

  const now = new Date().toISOString();
  const { data, error } = await admin
    .from("head_lead_applications")
    .update({
      status: "declined",
      admin_note: params.note?.trim() || null,
      processed_at: now,
      processed_by: params.adminUserId,
      decline_email_sent_at: params.declineEmailSentAt ?? null,
      updated_at: now,
    })
    .eq("id", params.applicationId)
    .in("status", ["pending", "reviewing"])
    .select("*")
    .maybeSingle();

  if (error) return { ok: false, reason: "db_error", detail: error.message };
  if (!data) {
    const existing = await getHeadLeadApplicationById(params.applicationId);
    if (!existing) return { ok: false, reason: "not_found" };
    return { ok: false, reason: "already_processed" };
  }
  return { ok: true, application: mapApplication(data as Record<string, unknown>) };
}

export async function markHeadLeadAgreementSent(params: {
  applicationId: string;
  sentAt?: string;
}): Promise<void> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return;
  await admin
    .from("head_lead_applications")
    .update({
      agreement_email_sent_at: params.sentAt ?? new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("id", params.applicationId);
}

async function nextAvailableHeadLeadCohort(): Promise<string | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;

  const { data, error } = await admin.from("head_beta_leads").select("cohort_id");
  if (error) {
    console.error("[head-lead-applications] cohort list", error.message);
    return null;
  }

  const taken = new Set(
    (data ?? []).map((row) => String((row as { cohort_id: string }).cohort_id).toUpperCase()),
  );
  for (const cohort of listHeadLeadCohortIds(HEAD_LEAD_SEATS)) {
    if (!taken.has(cohort)) return cohort;
  }
  return null;
}

export type AcceptHeadLeadResult =
  | {
      ok: true;
      application: HeadLeadApplicationRow;
      lead: HeadBetaLead;
      cohortId: string;
      codesSeeded: number;
      codes: string[];
    }
  | {
      ok: false;
      reason:
        | "not_found"
        | "already_processed"
        | "no_seats"
        | "not_configured"
        | "db_error"
        | "seed_failed";
      detail?: string;
    };

/**
 * Accept a Head Lead application:
 * next free HBL-0N cohort → create head_beta_leads → seed pod invite codes → link rows.
 */
export async function acceptHeadLeadApplication(params: {
  applicationId: string;
  adminUserId: string;
  payoutPolicy?: HeadLeadPayoutPolicy;
  codeCount?: number;
  note?: string | null;
}): Promise<AcceptHeadLeadResult> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return { ok: false, reason: "not_configured" };

  const existing = await getHeadLeadApplicationById(params.applicationId);
  if (!existing) return { ok: false, reason: "not_found" };
  if (existing.status === "accepted" && existing.head_beta_lead_id) {
    return { ok: false, reason: "already_processed" };
  }
  if (existing.status === "declined") {
    return { ok: false, reason: "already_processed" };
  }
  if (existing.status !== "pending" && existing.status !== "reviewing") {
    return { ok: false, reason: "already_processed" };
  }

  const cohortId = await nextAvailableHeadLeadCohort();
  if (!cohortId) return { ok: false, reason: "no_seats" };

  let lead: HeadBetaLead;
  try {
    lead = await createHeadLead(
      {
        display_name: existing.name,
        email: existing.email,
        cohort_id: cohortId,
        payout_policy: params.payoutPolicy ?? "as_you_go",
        status: "invited",
        notes: params.note?.trim() || `Accepted from application ${existing.id}`,
        application_id: existing.id,
      },
      params.adminUserId,
    );
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    if (/unique|duplicate|cohort/i.test(msg)) {
      return { ok: false, reason: "no_seats", detail: msg };
    }
    return { ok: false, reason: "db_error", detail: msg };
  }

  const codeCount = params.codeCount ?? HEAD_LEAD_CODE_BATCH_SIZE;
  const seeded = await seedInviteCodesForCohort({
    cohortId,
    count: codeCount,
    note: `Head Lead ${existing.name} · ${cohortId}`,
  });
  if (!seeded.ok) {
    // Best-effort rollback of the roster row so accept can be retried.
    await admin.from("head_beta_leads").delete().eq("id", lead.id);
    return { ok: false, reason: "seed_failed", detail: seeded.detail };
  }

  const now = new Date().toISOString();
  const { data: updated, error: updErr } = await admin
    .from("head_lead_applications")
    .update({
      status: "accepted",
      head_beta_lead_id: lead.id,
      processed_at: now,
      processed_by: params.adminUserId,
      invite_codes_seeded: seeded.codes.length,
      admin_note: params.note?.trim() || existing.admin_note,
      updated_at: now,
    })
    .eq("id", existing.id)
    .in("status", ["pending", "reviewing"])
    .select("*")
    .maybeSingle();

  if (updErr || !updated) {
    // Lead + codes exist; surface as already needing resend path rather than duplicate.
    console.error(
      "[head-lead-applications] accept link failed",
      updErr?.message ?? "no_row",
      lead.id,
    );
    return {
      ok: true,
      application: {
        ...existing,
        status: "accepted",
        head_beta_lead_id: lead.id,
        invite_codes_seeded: seeded.codes.length,
        processed_at: now,
        processed_by: params.adminUserId,
      },
      lead,
      cohortId,
      codesSeeded: seeded.codes.length,
      codes: seeded.codes,
    };
  }

  return {
    ok: true,
    application: mapApplication(updated as Record<string, unknown>),
    lead,
    cohortId,
    codesSeeded: seeded.codes.length,
    codes: seeded.codes,
  };
}

export async function listInviteCodesForCohort(cohortId: string): Promise<string[]> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];

  const { data, error } = await admin
    .from("invite_codes")
    .select("code")
    .eq("cohort_id", cohortId)
    .is("revoked_at", null)
    .order("created_at", { ascending: true });

  if (error) {
    console.error("[head-lead-applications] list codes", error.message);
    return [];
  }
  return (data ?? []).map((row) => String((row as { code: string }).code));
}
