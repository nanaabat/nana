import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { isEnvComplimentaryCode } from "@/lib/billing/complimentary-codes";
import { TEAMS_INVITE_COHORT_ALIASES } from "@/lib/pricing/teams-plans";
import type { InviteCodeRow } from "@/types/billing";

/** Cohort for the 1000 locally generated single-use paid-beta codes. */
export const DEFAULT_BETA_INVITE_COHORT = "beta-2026-06-27";

/** Assigned pool codes expire if unused at checkout after this many days. */
export const ASSIGNED_INVITE_TTL_DAYS = 30;

/**
 * Pool formats:
 * - ESI-XXXXX-XXXXX-XXXXX (Pro Beta / legacy beta)
 * - PRO-XXXXX-XXXXX-XXXXX (Pro+)
 * - PLUS-XXXXX-XXXXX-XXXXX (Plus)
 * - TCORE|TBETA|TPREM-XXXXX-XXXXX-XXXXX (Teams)
 */
const POOL_INVITE_CODE_RE =
  /^(ESI|PRO|PLUS|TCORE|TBETA|TPREM|TPACK)-[A-Z0-9]{5}-[A-Z0-9]{5}-[A-Z0-9]{5}$/;

function normalizeCode(raw: string): string {
  return raw.trim().toUpperCase();
}

export function isPoolInviteCode(code: string): boolean {
  return POOL_INVITE_CODE_RE.test(normalizeCode(code));
}

/** Cohort ids that unlock invite-gated Individual SKUs. */
export const INDIVIDUAL_INVITE_COHORT_ALIASES: Record<string, readonly string[]> = {
  "pro-beta": ["pro-beta", "beta-2026-06-27", "beta"],
  "pro-plus": ["pro-plus", "pro"],
  plus: ["plus"],
};

/** Cohort ids that unlock invite-gated Individual or Teams SKUs. */
export function inviteCohortMatchesProduct(
  cohortId: string | null | undefined,
  productCohort: string
): boolean {
  const cohort = (cohortId ?? "").trim().toLowerCase();
  if (!cohort) return false;
  const aliases =
    INDIVIDUAL_INVITE_COHORT_ALIASES[productCohort] ??
    TEAMS_INVITE_COHORT_ALIASES[productCohort] ??
    [productCohort];
  return aliases.some((a) => a.toLowerCase() === cohort);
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
    first_month_free: Boolean(raw.first_month_free),
    reusable: Boolean(raw.reusable),
    redeemed_by: (raw.redeemed_by as string | null) ?? null,
    redeemed_at: (raw.redeemed_at as string | null) ?? null,
    revoked_at: (raw.revoked_at as string | null) ?? null,
    created_at: String(raw.created_at),
  };
}

export type InviteFailureReason =
  | "invalid"
  | "revoked"
  | "already_redeemed"
  | "expired"
  | "not_configured";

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

  // Assigned-but-unused pool codes expire after TTL (freed by release RPC / accept).
  if (!invite.reusable && !invite.complimentary) {
    const { data: assignment } = await admin
      .from("beta_code_requests")
      .select("email_sent_at, status")
      .eq("invite_code_id", invite.id)
      .eq("status", "accepted")
      .maybeSingle();

    const sentAt = assignment?.email_sent_at
      ? new Date(String(assignment.email_sent_at)).getTime()
      : NaN;
    if (Number.isFinite(sentAt)) {
      const ageMs = Date.now() - sentAt;
      if (ageMs > ASSIGNED_INVITE_TTL_DAYS * 24 * 60 * 60 * 1000) {
        return { ok: false, reason: "expired" };
      }
    }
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
  const { data, error } = await admin
    .from("invite_codes")
    .update({ redeemed_by: userId, redeemed_at: now })
    .eq("id", inviteId)
    .is("redeemed_by", null)
    .is("revoked_at", null)
    .select("id")
    .maybeSingle();

  if (error) throw new Error(error.message);
  // Idempotent: already redeemed by this or another path is OK for webhook retries.
  if (!data) {
    const { data: existing } = await admin
      .from("invite_codes")
      .select("redeemed_by")
      .eq("id", inviteId)
      .maybeSingle();
    if (existing?.redeemed_by && String(existing.redeemed_by) === userId) return;
    if (existing?.redeemed_by) return; // already consumed — treat as success for retries
    throw new Error("invite_redeem_failed");
  }
}

/**
 * Atomically accept a pending beta request and claim one unused pool invite.
 * Prefers Postgres RPC (transactional). Falls back to JS allocate+mark if RPC missing.
 */
export async function acceptRequestWithInviteCode(params: {
  requestId: string;
  adminUserId: string;
  cohortId?: string | null;
}): Promise<
  | { ok: true; invite: InviteCodeRow }
  | { ok: false; reason: "no_codes" | "not_pending" | "not_configured" | "db_error"; detail?: string }
> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return { ok: false, reason: "not_configured" };

  const cohort = resolveInviteCohort(params.cohortId);

  const { data: rpcData, error: rpcError } = await admin.rpc(
    "accept_beta_request_with_invite",
    {
      p_request_id: params.requestId,
      p_admin_id: params.adminUserId,
      p_cohort: cohort,
    },
  );

  if (!rpcError) {
    const row = Array.isArray(rpcData) ? rpcData[0] : rpcData;
    if (!row?.invite_id || !row?.invite_code) {
      // Distinguish empty claim: request gone vs pool empty
      const { data: req } = await admin
        .from("beta_code_requests")
        .select("status")
        .eq("id", params.requestId)
        .maybeSingle();
      if (!req || (req.status !== "pending" && req.status !== "signed")) {
        return { ok: false, reason: "not_pending" };
      }
      return { ok: false, reason: "no_codes" };
    }
    return {
      ok: true,
      invite: {
        id: String(row.invite_id),
        code: String(row.invite_code),
        cohort_id: cohort,
        note: null,
        complimentary: false,
        first_month_free: false,
        reusable: false,
        redeemed_by: null,
        redeemed_at: null,
        revoked_at: null,
        created_at: new Date().toISOString(),
      },
    };
  }

  // RPC not migrated yet — safer fallback with unique invite_code_id constraint.
  if (!/function|does not exist|schema cache/i.test(rpcError.message)) {
    return { ok: false, reason: "db_error", detail: rpcError.message };
  }

  for (let attempt = 0; attempt < 8; attempt++) {
    const invite = await allocateUnusedInviteCode(cohort);
    if (!invite) return { ok: false, reason: "no_codes" };

    const now = new Date().toISOString();
    const programEnds = new Date(
      Date.now() + 30 * 24 * 60 * 60 * 1000,
    ).toISOString();
    const { data: updated, error: updErr } = await admin
      .from("beta_code_requests")
      .update({
        status: "accepted",
        invite_code_id: invite.id,
        processed_at: now,
        processed_by: params.adminUserId,
        email_sent_at: now,
        program_starts_at: now,
        program_ends_at: programEnds,
        discontinued_at: null,
        discontinued_by: null,
        discontinued_reason: null,
        continued_at: null,
      })
      .eq("id", params.requestId)
      .eq("status", "signed")
      .select("id")
      .maybeSingle();

    if (updErr) {
      if (/unique|duplicate/i.test(updErr.message)) continue;
      return { ok: false, reason: "db_error", detail: updErr.message };
    }
    if (!updated) return { ok: false, reason: "not_pending" };
    return { ok: true, invite };
  }

  return { ok: false, reason: "no_codes" };
}

export async function getInviteCodeById(id: string): Promise<InviteCodeRow | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;
  const { data, error } = await admin.from("invite_codes").select("*").eq("id", id).maybeSingle();
  if (error || !data) return null;
  return mapRow(data as Record<string, unknown>);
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

  // Best-effort: recycle expired unused assignments before picking.
  await admin.rpc("release_expired_beta_invite_assignments", { p_ttl_days: ASSIGNED_INVITE_TTL_DAYS });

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
      .is("assigned_email", null)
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
    .is("revoked_at", null)
    .is("assigned_email", null);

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

/** Crockford Base32 (no I/L/O/U) — matches scripts/generate-beta-invite-codes.mjs */
const INVITE_CODE_ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

function randomInviteSegment(length: number): string {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  let out = "";
  for (let i = 0; i < length; i++) {
    out += INVITE_CODE_ALPHABET[bytes[i]! % INVITE_CODE_ALPHABET.length];
  }
  return out;
}

export type InviteCodePrefix = "ESI" | "PRO" | "PLUS";

export function generatePoolInviteCodeString(prefix: InviteCodePrefix = "ESI"): string {
  return `${prefix}-${randomInviteSegment(5)}-${randomInviteSegment(5)}-${randomInviteSegment(5)}`;
}

/**
 * Insert unused single-use invite codes for a Head Lead (or other) cohort.
 * Codes use ESI-XXXXX-XXXXX-XXXXX by default.
 */
export async function seedInviteCodesForCohort(params: {
  cohortId: string;
  count: number;
  note?: string | null;
}): Promise<
  | { ok: true; codes: string[] }
  | { ok: false; detail: string }
> {
  return seedInviteCodesForCohortWithPrefix({
    ...params,
    prefix: "ESI",
  });
}

/**
 * Insert unused single-use invite codes with ESI / PRO / PLUS prefix.
 * cohort_id is stored as provided (e.g. pro-plus, plus, pro-beta).
 */
export async function seedInviteCodesForCohortWithPrefix(params: {
  cohortId: string;
  prefix: InviteCodePrefix;
  count: number;
  note?: string | null;
}): Promise<
  | { ok: true; codes: string[] }
  | { ok: false; detail: string }
> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return { ok: false, detail: "not_configured" };

  const cohort = params.cohortId.trim();
  const count = Math.max(1, Math.min(500, Math.floor(params.count)));
  if (!cohort) return { ok: false, detail: "cohort_required" };

  const codes: string[] = [];
  const seen = new Set<string>();
  let guard = 0;
  while (codes.length < count && guard < count * 40) {
    guard += 1;
    const code = generatePoolInviteCodeString(params.prefix);
    if (seen.has(code)) continue;
    seen.add(code);
    codes.push(code);
  }
  if (codes.length < count) {
    return { ok: false, detail: "could_not_generate_unique_codes" };
  }

  const note = params.note?.trim() || `Cohort ${cohort}`;
  const rows = codes.map((code) => ({
    code,
    cohort_id: cohort,
    note,
    complimentary: false,
    reusable: false,
  }));

  // Insert in chunks to stay under payload limits.
  const chunkSize = 50;
  const inserted: string[] = [];
  for (let i = 0; i < rows.length; i += chunkSize) {
    const chunk = rows.slice(i, i + chunkSize);
    const { data, error } = await admin.from("invite_codes").insert(chunk).select("code");
    if (error) {
      // Retry chunk one-by-one on unique conflicts.
      if (/duplicate|unique/i.test(error.message)) {
        for (const row of chunk) {
          const { data: one, error: oneErr } = await admin
            .from("invite_codes")
            .insert(row)
            .select("code")
            .maybeSingle();
          if (oneErr) {
            // Generate a fresh code and retry once.
            const alt = { ...row, code: generatePoolInviteCodeString(params.prefix) };
            const { data: altRow, error: altErr } = await admin
              .from("invite_codes")
              .insert(alt)
              .select("code")
              .maybeSingle();
            if (altErr || !altRow) {
              return {
                ok: false,
                detail: altErr?.message ?? oneErr.message,
              };
            }
            inserted.push(String(altRow.code));
          } else if (one) {
            inserted.push(String(one.code));
          }
        }
        continue;
      }
      return { ok: false, detail: error.message };
    }
    for (const row of data ?? []) {
      inserted.push(String((row as { code: string }).code));
    }
  }

  return { ok: true, codes: inserted };
}
