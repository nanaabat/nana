import { assertSameOrigin } from "@/lib/api/assert-same-origin";
import { jsonError, jsonOk } from "@/lib/api/http-error";
import { requireAdminCapability } from "@/lib/auth/require-capability";
import { mintTeamPremiumPack5Invite } from "@/lib/db/team-premium-pack5-invite";
import {
  TEAMS_PREMIUM_PACK5_MONTHLY_USD,
  TEAMS_PREMIUM_PACK5_SEATS,
} from "@/lib/pricing/teams-plans";

/** Mint a single-use Core Plus · Team of 5 checkout link ($300/mo on Stripe). */
export async function POST(request: Request) {
  const originBlock = assertSameOrigin(request);
  if (originBlock) return originBlock;

  const gate = await requireAdminCapability(request, "beta_invites");
  if (!gate.ok) return gate.response;

  let body: { note?: string };
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  const minted = await mintTeamPremiumPack5Invite({
    adminEmail: gate.admin.email,
    note: body.note,
  });

  if (!minted.ok) {
    return jsonError(request, minted.reason === "not_configured" ? 503 : 500, {
      code: minted.reason,
      message: minted.detail ?? "Could not mint team pack invite.",
    });
  }

  return jsonOk(request, {
    ok: true,
    product: "teams-premium-pack5",
    plan: "Core Plus · Team of 5",
    seats: TEAMS_PREMIUM_PACK5_SEATS,
    monthly_usd: TEAMS_PREMIUM_PACK5_MONTHLY_USD,
    per_seat_usd: TEAMS_PREMIUM_PACK5_MONTHLY_USD / TEAMS_PREMIUM_PACK5_SEATS,
    invite_code: minted.invite.code,
    checkout_path: minted.checkout_path,
    checkout_url: minted.checkout_url,
    single_use: true,
    after_pay: "/account/members — create team and invite up to 5 seats",
  });
}
