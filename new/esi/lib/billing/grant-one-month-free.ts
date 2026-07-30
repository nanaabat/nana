import {
  COMPLIMENTARY_ACCESS_DAYS,
  complimentaryPeriodEndIso,
} from "@/lib/billing/complimentary-period";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { findAuthUserIdByEmail } from "@/lib/db/vault-collaborator-invites";
import { upsertUserSubscription } from "@/lib/db/subscriptions";
import { BETA_PROGRAM_MONTH_DAYS } from "@/lib/issues/types";

/** Stable admin_notes marker when the DB column is not migrated yet. */
export const ONE_MONTH_FREE_NOTES_MARKER = "[one_month_free]";

export function requestHasOneMonthFreeOverride(row: {
  one_month_free_override?: boolean | null;
  admin_notes?: string | null;
}): boolean {
  if (row.one_month_free_override === true) return true;
  return (row.admin_notes ?? "").includes(ONE_MONTH_FREE_NOTES_MARKER);
}

function withOverrideMarker(notes: string | null | undefined): string {
  const base = (notes ?? "").trim();
  if (base.includes(ONE_MONTH_FREE_NOTES_MARKER)) return base;
  return base
    ? `${ONE_MONTH_FREE_NOTES_MARKER} ${base}`
    : ONE_MONTH_FREE_NOTES_MARKER;
}

/** Mark an invite complimentary for a single 30-day activation window. */
export async function markInviteComplimentaryOneMonth(params: {
  inviteId: string;
  email: string;
  adminEmail: string;
}): Promise<{ ok: true; code: string } | { ok: false; reason: string }> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return { ok: false, reason: "not_configured" };

  const note = `Complimentary 30d (1 month free override) for ${params.email} by ${params.adminEmail} (${new Date().toISOString().slice(0, 10)})`;

  const { data, error } = await admin
    .from("invite_codes")
    .update({
      complimentary: true,
      first_month_free: false,
      note,
    })
    .eq("id", params.inviteId)
    .is("revoked_at", null)
    .select("code")
    .maybeSingle();

  if (error) return { ok: false, reason: error.message };
  if (!data?.code) return { ok: false, reason: "invite_missing" };
  return { ok: true, code: String(data.code) };
}

async function ensureProgramWindowOneMonth(requestId: string): Promise<void> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return;

  const { data: row } = await admin
    .from("beta_code_requests")
    .select("program_ends_at, program_starts_at, status")
    .eq("id", requestId)
    .maybeSingle();
  if (!row || row.status !== "accepted") return;

  const periodMs = BETA_PROGRAM_MONTH_DAYS * 24 * 60 * 60 * 1000;
  const currentEnd = row.program_ends_at
    ? new Date(String(row.program_ends_at)).getTime()
    : 0;
  const minEnd = Date.now() + periodMs;
  const nextEnd = new Date(Math.max(currentEnd, minEnd)).toISOString();
  const startsAt = row.program_starts_at
    ? String(row.program_starts_at)
    : new Date().toISOString();

  await admin
    .from("beta_code_requests")
    .update({
      program_starts_at: startsAt,
      program_ends_at: nextEnd,
      continued_at: new Date().toISOString(),
      discontinued_at: null,
      discontinued_by: null,
      discontinued_reason: null,
    })
    .eq("id", requestId)
    .eq("status", "accepted");
}

async function flagRequestOneMonthFree(params: {
  requestId: string;
  adminNotes: string | null;
}): Promise<{ ok: true } | { ok: false; reason: string }> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return { ok: false, reason: "not_configured" };

  const grantedAt = new Date().toISOString();
  const notes = withOverrideMarker(params.adminNotes);

  const withColumn = await admin
    .from("beta_code_requests")
    .update({
      one_month_free_override: true,
      one_month_free_granted_at: grantedAt,
      admin_notes: notes,
    })
    .eq("id", params.requestId)
    .select("id")
    .maybeSingle();

  if (!withColumn.error && withColumn.data) return { ok: true };

  // Column not migrated yet: notes marker only.
  const notesOnly = await admin
    .from("beta_code_requests")
    .update({ admin_notes: notes })
    .eq("id", params.requestId)
    .select("id")
    .maybeSingle();

  if (notesOnly.error || !notesOnly.data) {
    return {
      ok: false,
      reason: notesOnly.error?.message || withColumn.error?.message || "flag_failed",
    };
  }
  return { ok: true };
}

export type GrantOneMonthFreeResult =
  | {
      ok: true;
      path: "queued" | "invite_ready" | "direct_grant";
      invite_code?: string;
      current_period_end?: string;
      already?: boolean;
    }
  | { ok: false; reason: string; detail?: string };

/**
 * Admin Applications Inbox: 1-month free override for a beta applicant.
 * - Pending / agreement / signed: queue flag; applied to invite on accept.
 * - Accepted: convert invite to complimentary; if auth user exists, activate 30d seat.
 */
export async function grantOneMonthFreeForBetaRequest(params: {
  requestId: string;
  adminEmail: string;
}): Promise<GrantOneMonthFreeResult> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return { ok: false, reason: "not_configured" };

  const { data: raw, error } = await admin
    .from("beta_code_requests")
    .select("*")
    .eq("id", params.requestId)
    .maybeSingle();

  if (error || !raw) {
    return { ok: false, reason: "not_found", detail: error?.message };
  }

  const status = String(raw.status ?? "");
  if (status === "rejected") {
    return { ok: false, reason: "rejected" };
  }

  const email = String(raw.email ?? "").trim().toLowerCase();
  if (!email) return { ok: false, reason: "missing_email" };

  const already = requestHasOneMonthFreeOverride({
    one_month_free_override: raw.one_month_free_override as boolean | null,
    admin_notes: raw.admin_notes as string | null,
  });

  const flagged = await flagRequestOneMonthFree({
    requestId: params.requestId,
    adminNotes: (raw.admin_notes as string | null) ?? null,
  });
  if (!flagged.ok) return { ok: false, reason: flagged.reason };

  if (status !== "accepted" || !raw.invite_code_id) {
    return { ok: true, path: "queued", already };
  }

  const inviteId = String(raw.invite_code_id);
  const marked = await markInviteComplimentaryOneMonth({
    inviteId,
    email,
    adminEmail: params.adminEmail,
  });
  if (!marked.ok) {
    return { ok: false, reason: "invite_update_failed", detail: marked.reason };
  }

  await ensureProgramWindowOneMonth(params.requestId);

  const userId = await findAuthUserIdByEmail(email);
  const periodEnd = complimentaryPeriodEndIso(COMPLIMENTARY_ACCESS_DAYS);

  if (!userId) {
    return {
      ok: true,
      path: "invite_ready",
      invite_code: marked.code,
      current_period_end: periodEnd,
      already,
    };
  }

  try {
    await upsertUserSubscription({
      user_id: userId,
      status: "active",
      current_period_end: periodEnd,
      invite_code_id: inviteId,
      stripe_customer_id: null,
      stripe_subscription_id: null,
      product: "pro-beta",
      canceled_at: null,
    });
  } catch (e) {
    return {
      ok: false,
      reason: "subscription_failed",
      detail: e instanceof Error ? e.message : String(e),
    };
  }

  return {
    ok: true,
    path: "direct_grant",
    invite_code: marked.code,
    current_period_end: periodEnd,
    already,
  };
}

/** Call after accept reserves an invite, when the request has the override queued. */
export async function applyOneMonthFreeOverrideToInvite(params: {
  inviteId: string;
  email: string;
  adminEmail: string;
}): Promise<{ ok: true; code: string } | { ok: false; reason: string }> {
  return markInviteComplimentaryOneMonth(params);
}
