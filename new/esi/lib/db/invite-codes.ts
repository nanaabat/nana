import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { isEnvComplimentaryCode } from "@/lib/billing/complimentary-codes";
import type { InviteCodeRow } from "@/types/billing";

/** Cohort for the 1000 locally generated single-use paid-beta codes. */
export const DEFAULT_BETA_INVITE_COHORT = "beta-2026-06-27";

/**
 * Generated pool format: ESI-XXXXX-XXXXX-XXXXX (not legacy ESI-BETA-001 style).
 * Only these may be emailed on admin approve.
 */
const POOL_INVITE_CODE_RE = /^ESI-[A-Z0-9]{5}-[A-Z0-9]{5}-[A-Z0-9]{5}$/;

function normalizeCode(raw: string): string {
  return raw.trim().toUpperCase();
}

export function isPoolInviteCode(code: string): boolean {
  return POOL_INVITE_CODE_RE.test(normalizeCode(code));
}

function resolveInviteCohort(cohortId?: string | null): string {
  const fromArg = cohortId?.trim();
  if (fromArg) return fromArg;
  return DEFAULT_BETA_INVITE_COHORT;
}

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

export type InviteFailureReason = "invalid" | "revoked" | "already_redeemed" | "not_configured";

export type InviteValidation =
  | { ok: true; invite: InviteCodeRow }
  | { ok: false; reason: InviteFailureReason };

export type InviteInspection =
  | {
      ok: true;
      source: "env";
      code: string;
      complimentary: true;
      reusable: true;
    }
  | {
      ok: true;
      source: "db";
      invite: InviteCodeRow;
      complimentary: boolean;
      reusable: boolean;
    }
  | { ok: false; reason: InviteFailureReason };

export async function inspectInviteCode(code: string): Promise<InviteInspection> {
  const normalized = normalizeCode(code);
  if (!normalized) return { ok: false, reason: "invalid" };

  if (isEnvComplimentaryCode(normalized)) {
    return {
      ok: true,
      source: "env",
      code: normalized,
      complimentary: true,
      reusable: true,
    };
  }

  const validation = await validateInviteCode(normalized);
  if (!validation.ok) return { ok: false, reason: validation.reason };

  return {
    ok: true,
    source: "db",
    invite: validation.invite,
    complimentary: validation.invite.complimentary,
    reusable: validation.invite.reusable,
  };
}

export async function validateInviteCode(code: string): Promise<InviteValidation> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) {
    return { ok: false, reason: "not_configured" };
  }

  const normalized = normalizeCode(code);
  if (!normalized) return { ok: false, reason: "invalid" };

  const { data, error } = await admin
    .from("invite_codes")
    .select("*")
    .eq("code", normalized)
    .maybeSingle();

  if (error || !data) return { ok: false, reason: "invalid" };

  const invite = mapRow(data as Record<string, unknown>);
  if (invite.revoked_at) return { ok: false, reason: "revoked" };
  if (invite.redeemed_by && !invite.reusable) {
    return { ok: false, reason: "already_redeemed" };
  }

  return { ok: true, invite };
}

export async function redeemInviteCode(
  inviteId: string,
  userId: string
): Promise<void> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) {
    throw new Error("SUPABASE_SERVICE_ROLE_KEY required to redeem invite codes");
  }

  const now = new Date().toISOString();
  const { error } = await admin
    .from("invite_codes")
    .update({ redeemed_by: userId, redeemed_at: now })
    .eq("id", inviteId)
    .is("redeemed_by", null)
    .is("revoked_at", null);

  if (error) throw new Error(error.message);
}

export async function revokeInviteCode(inviteId: string): Promise<void> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) {
    throw new Error("SUPABASE_SERVICE_ROLE_KEY required to revoke invite codes");
  }

  const { error } = await admin
    .from("invite_codes")
    .update({ revoked_at: new Date().toISOString() })
    .eq("id", inviteId);

  if (error) throw new Error(error.message);
}

/**
 * Pick the next unused single-use code from the paid-beta pool.
 * - Cohort defaults to beta-2026-06-27 (the 1000 generated codes)
 * - Never complimentary / reusable / legacy ESI-BETA-NNN
 * - Skips codes already emailed (invite_code_id on beta_code_requests)
 * - Redeemed codes stay unusable (redeemed_by set at checkout)
 */
export async function allocateUnusedInviteCode(cohortId?: string | null): Promise<InviteCodeRow | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;

  const cohort = resolveInviteCohort(cohortId);
  const pageSize = 200;
  let offset = 0;

  for (;;) {
    const { data, error } = await admin
      .from("invite_codes")
      .select("*")
      .eq("cohort_id", cohort)
      .eq("complimentary", false)
      .eq("reusable", false)
      .is("redeemed_by", null)
      .is("revoked_at", null)
      .order("created_at", { ascending: true })
      .range(offset, offset + pageSize - 1);

    if (error) throw new Error(error.message);
    if (!data?.length) return null;

    const poolRows = data.filter((row) =>
      isPoolInviteCode(String((row as Record<string, unknown>).code ?? "")),
    );
    const ids = poolRows.map((row) => String((row as Record<string, unknown>).id));
    if (ids.length) {
      const { data: assigned } = await admin
        .from("beta_code_requests")
        .select("invite_code_id")
        .in("invite_code_id", ids);

      const assignedSet = new Set(
        (assigned ?? []).map((row) => String((row as { invite_code_id: string }).invite_code_id)),
      );

      const available = poolRows.find(
        (row) => !assignedSet.has(String((row as Record<string, unknown>).id)),
      );
      if (available) return mapRow(available as Record<string, unknown>);
    }

    if (data.length < pageSize) return null;
    offset += pageSize;
  }
}

export async function countAvailableInviteCodes(cohortId?: string | null): Promise<number | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;

  const cohort = resolveInviteCohort(cohortId);
  const { data, error } = await admin
    .from("invite_codes")
    .select("id, code")
    .eq("cohort_id", cohort)
    .eq("complimentary", false)
    .eq("reusable", false)
    .is("redeemed_by", null)
    .is("revoked_at", null);

  if (error) throw new Error(error.message);

  const poolRows = (data ?? []).filter((row) =>
    isPoolInviteCode(String((row as { code?: string }).code ?? "")),
  );
  const ids = poolRows.map((row) => String((row as { id: string }).id));
  if (!ids.length) return 0;

  const { data: assigned } = await admin
    .from("beta_code_requests")
    .select("invite_code_id")
    .in("invite_code_id", ids);

  const assignedSet = new Set(
    (assigned ?? []).map((row) => String((row as { invite_code_id: string }).invite_code_id)),
  );

  return ids.filter((id) => !assignedSet.has(id)).length;
}
