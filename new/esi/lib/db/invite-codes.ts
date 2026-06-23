import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import type { InviteCodeRow } from "@/types/billing";

function normalizeCode(raw: string): string {
  return raw.trim().toUpperCase();
}

function mapRow(raw: Record<string, unknown>): InviteCodeRow {
  return {
    id: String(raw.id),
    code: String(raw.code),
    cohort_id: (raw.cohort_id as string | null) ?? null,
    note: (raw.note as string | null) ?? null,
    redeemed_by: (raw.redeemed_by as string | null) ?? null,
    redeemed_at: (raw.redeemed_at as string | null) ?? null,
    revoked_at: (raw.revoked_at as string | null) ?? null,
    created_at: String(raw.created_at),
  };
}

export type InviteValidation =
  | { ok: true; invite: InviteCodeRow }
  | { ok: false; reason: "invalid" | "revoked" | "already_redeemed" | "not_configured" };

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
  if (invite.redeemed_by) return { ok: false, reason: "already_redeemed" };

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
