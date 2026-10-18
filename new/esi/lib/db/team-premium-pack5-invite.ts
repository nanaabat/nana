/**
 * Mint a single-use invite + checkout URL for Core Plus · Team of 5 ($300/mo).
 */
import crypto from "node:crypto";

import { env } from "@/config/env";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { isPoolInviteCode } from "@/lib/db/invite-codes";
import { buildCheckoutPath } from "@/lib/pricing/tiers";
import {
  TEAMS_INVITE_COHORTS,
  TEAMS_PREMIUM_PACK5_MONTHLY_USD,
  TEAMS_PREMIUM_PACK5_SEATS,
} from "@/lib/pricing/teams-plans";
import type { InviteCodeRow } from "@/types/billing";

const ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

function randomSegment(bytes: number): string {
  const buf = crypto.randomBytes(bytes);
  let out = "";
  for (let i = 0; i < bytes; i++) {
    out += ALPHABET[buf[i]! % ALPHABET.length];
  }
  return out;
}

export function generateTeamPremiumPack5Code(): string {
  return `TPACK-${randomSegment(5)}-${randomSegment(5)}-${randomSegment(5)}`;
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

export function teamPremiumPack5CheckoutUrl(inviteCode: string): string {
  const path = buildCheckoutPath({
    product: "teams-premium-pack5",
    invite: inviteCode,
  });
  const base = env.NEXT_PUBLIC_APP_URL.replace(/\/+$/, "");
  return `${base}${path}`;
}

export type MintTeamPremiumPack5Result =
  | {
      ok: true;
      invite: InviteCodeRow;
      checkout_path: string;
      checkout_url: string;
      seats: number;
      monthly_usd: number;
    }
  | { ok: false; reason: "not_configured" | "db_error"; detail?: string };

export async function mintTeamPremiumPack5Invite(params: {
  adminEmail: string;
  note?: string;
}): Promise<MintTeamPremiumPack5Result> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return { ok: false, reason: "not_configured" };

  const cohort = TEAMS_INVITE_COHORTS["teams-premium-pack5"];
  let code = generateTeamPremiumPack5Code();
  for (let attempt = 0; attempt < 8; attempt++) {
    if (!isPoolInviteCode(code)) {
      code = generateTeamPremiumPack5Code();
      continue;
    }
    const { data, error } = await admin
      .from("invite_codes")
      .insert({
        code,
        cohort_id: cohort,
        complimentary: false,
        reusable: false,
        first_month_free: false,
        note:
          params.note?.trim() ||
          `Core Plus team of ${TEAMS_PREMIUM_PACK5_SEATS} ($${TEAMS_PREMIUM_PACK5_MONTHLY_USD}/mo) minted by ${params.adminEmail}`,
      })
      .select("*")
      .maybeSingle();

    if (!error && data) {
      const invite = mapRow(data as Record<string, unknown>);
      const checkout_path = buildCheckoutPath({
        product: "teams-premium-pack5",
        invite: invite.code,
      });
      return {
        ok: true,
        invite,
        checkout_path,
        checkout_url: teamPremiumPack5CheckoutUrl(invite.code),
        seats: TEAMS_PREMIUM_PACK5_SEATS,
        monthly_usd: TEAMS_PREMIUM_PACK5_MONTHLY_USD,
      };
    }
    if (error && !/duplicate|unique/i.test(error.message)) {
      return { ok: false, reason: "db_error", detail: error.message };
    }
    code = generateTeamPremiumPack5Code();
  }

  return { ok: false, reason: "db_error", detail: "could_not_mint_unique_code" };
}
