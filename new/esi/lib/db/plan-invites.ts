/**
 * Admin: allocate a plan invite code and email checkout link.
 * Uses invite_codes.assigned_email (same pattern as Head Lead recruits).
 */
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { isPoolInviteCode } from "@/lib/db/invite-codes";
import {
  getPlanInviteTier,
  type PlanInviteTierId,
} from "@/lib/billing/plan-invite-tiers";
import { isResendConfigured } from "@/lib/email/resend";
import { sendPlanInviteEmail } from "@/lib/email/send-plan-invite-email";
import type { InviteCodeRow } from "@/types/billing";

function mapRow(raw: Record<string, unknown>): InviteCodeRow {
  return {
    id: String(raw.id),
    code: String(raw.code),
    cohort_id: (raw.cohort_id as string | null) ?? null,
    note: (raw.note as string | null) ?? null,
    complimentary: Boolean(raw.complimentary),
    reusable: Boolean(raw.reusable),
    redeemed_by: (raw.redeemed_by as string | null) ?? null,
    redeemed_at: (raw.redeemed_at as string | null) ?? null,
    revoked_at: (raw.revoked_at as string | null) ?? null,
    created_at: String(raw.created_at),
  };
}

function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export async function countPlanInviteCodesLeft(tierId: PlanInviteTierId): Promise<number> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return 0;
  const tier = getPlanInviteTier(tierId);
  const cohorts = [...new Set([tier.cohortId, ...tier.cohortFallbacks])];

  let total = 0;
  for (const cohort of cohorts) {
    const { data, error } = await admin
      .from("invite_codes")
      .select("id, code")
      .eq("cohort_id", cohort)
      .eq("complimentary", false)
      .eq("reusable", false)
      .is("redeemed_by", null)
      .is("revoked_at", null)
      .is("assigned_email", null);
    if (error || !data) continue;
    total += data.filter((row) => isPoolInviteCode(String((row as { code?: string }).code ?? ""))).length;
  }
  return total;
}

export async function countAllPlanInviteCodesLeft(): Promise<
  Record<PlanInviteTierId, number>
> {
  const [proBeta, proPlus, plus] = await Promise.all([
    countPlanInviteCodesLeft("pro-beta"),
    countPlanInviteCodesLeft("pro-plus"),
    countPlanInviteCodesLeft("plus"),
  ]);
  return { "pro-beta": proBeta, "pro-plus": proPlus, plus };
}

export type SendPlanInviteResult =
  | {
      ok: true;
      invite: InviteCodeRow;
      email_id: string | null;
      already: boolean;
      tier: PlanInviteTierId;
    }
  | {
      ok: false;
      reason:
        | "invalid_email"
        | "not_configured"
        | "email_not_configured"
        | "no_codes"
        | "db_error"
        | "email_failed";
      detail?: string;
    };

/**
 * Allocate (or reuse) a code for this email + tier, then email checkout.
 */
export async function sendPlanInviteToEmail(params: {
  email: string;
  tierId: PlanInviteTierId;
  adminEmail: string;
  /** When true, skip Resend and only allocate (rare / dry-run). */
  skipEmail?: boolean;
}): Promise<SendPlanInviteResult> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return { ok: false, reason: "not_configured" };

  const email = normalizeEmail(params.email);
  if (!isValidEmail(email)) return { ok: false, reason: "invalid_email" };

  const tier = getPlanInviteTier(params.tierId);
  const cohorts = [...new Set([tier.cohortId, ...tier.cohortFallbacks])];

  // Resend existing assignment for this email in any of the tier's cohorts.
  for (const cohort of cohorts) {
    const { data: existing } = await admin
      .from("invite_codes")
      .select("*")
      .eq("cohort_id", cohort)
      .eq("assigned_email", email)
      .is("revoked_at", null)
      .is("redeemed_by", null)
      .maybeSingle();

    if (existing) {
      const invite = mapRow(existing as Record<string, unknown>);
      if (params.skipEmail) {
        return { ok: true, invite, email_id: null, already: true, tier: params.tierId };
      }
      if (!isResendConfigured()) {
        return { ok: false, reason: "email_not_configured" };
      }
      const emailed = await sendPlanInviteEmail({
        to: email,
        inviteCode: invite.code,
        tierId: params.tierId,
      });
      if (!emailed.ok) {
        return {
          ok: false,
          reason: "email_failed",
          detail: emailed.detail ?? emailed.reason,
        };
      }
      return {
        ok: true,
        invite,
        email_id: emailed.id,
        already: true,
        tier: params.tierId,
      };
    }
  }

  // Pick first free pool code across cohorts (primary first).
  let candidate: Record<string, unknown> | null = null;
  for (const cohort of cohorts) {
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
    const found = ((pool ?? []) as Record<string, unknown>[]).find((row) =>
      isPoolInviteCode(String(row.code ?? ""))
    );
    if (found) {
      candidate = found;
      break;
    }
  }

  if (!candidate) return { ok: false, reason: "no_codes" };

  const now = new Date().toISOString();
  const { data: claimed, error: claimErr } = await admin
    .from("invite_codes")
    .update({
      assigned_email: email,
      assigned_at: now,
      note: `Admin plan invite (${tier.label}) to ${email} by ${params.adminEmail}`,
    })
    .eq("id", String(candidate.id))
    .is("assigned_email", null)
    .is("redeemed_by", null)
    .is("revoked_at", null)
    .select("*")
    .maybeSingle();

  if (claimErr) return { ok: false, reason: "db_error", detail: claimErr.message };
  if (!claimed) return { ok: false, reason: "no_codes", detail: "claim_race" };

  const invite = mapRow(claimed as Record<string, unknown>);

  if (params.skipEmail) {
    return { ok: true, invite, email_id: null, already: false, tier: params.tierId };
  }

  if (!isResendConfigured()) {
    await admin
      .from("invite_codes")
      .update({ assigned_email: null, assigned_at: null, note: null })
      .eq("id", invite.id);
    return { ok: false, reason: "email_not_configured" };
  }

  const emailed = await sendPlanInviteEmail({
    to: email,
    inviteCode: invite.code,
    tierId: params.tierId,
  });

  if (!emailed.ok) {
    await admin
      .from("invite_codes")
      .update({ assigned_email: null, assigned_at: null, note: null })
      .eq("id", invite.id);
    return {
      ok: false,
      reason: "email_failed",
      detail: emailed.detail ?? emailed.reason,
    };
  }

  return {
    ok: true,
    invite,
    email_id: emailed.id,
    already: false,
    tier: params.tierId,
  };
}

/**
 * Seed unused pool codes for a plan invite tier (Admin button).
 */
export async function seedPlanInviteCodes(params: {
  tierId: PlanInviteTierId;
  count: number;
}): Promise<{ ok: true; codes: string[] } | { ok: false; detail: string }> {
  const { seedInviteCodesForCohortWithPrefix } = await import("@/lib/db/invite-codes");
  const tier = getPlanInviteTier(params.tierId);
  return seedInviteCodesForCohortWithPrefix({
    cohortId: tier.cohortId,
    prefix: tier.prefix,
    count: params.count,
    note: `Admin seed ${tier.label} invite pool`,
  });
}
