import { assertSameOrigin } from "@/lib/api/assert-same-origin";
import { jsonError, jsonOk } from "@/lib/api/http-error";
import { requireAdminCapability } from "@/lib/auth/require-capability";
import {
  isPlanInviteTierId,
  PLAN_INVITE_TIERS,
  PLAN_INVITE_TIER_IDS,
} from "@/lib/billing/plan-invite-tiers";
import {
  countAllPlanInviteCodesLeft,
  seedPlanInviteCodes,
  sendPlanInviteToEmail,
} from "@/lib/db/plan-invites";
import { isPlanInviteEmailConfigured } from "@/lib/email/send-plan-invite-email";

export async function GET(request: Request) {
  const gate = await requireAdminCapability(request, "beta_invites");
  if (!gate.ok) return gate.response;

  const available = await countAllPlanInviteCodesLeft();
  return jsonOk(request, {
    email_configured: isPlanInviteEmailConfigured(),
    available,
    tiers: PLAN_INVITE_TIER_IDS.map((id) => ({
      id,
      label: PLAN_INVITE_TIERS[id].label,
      cohort: PLAN_INVITE_TIERS[id].cohortId,
      prefix: PLAN_INVITE_TIERS[id].prefix,
      monthly_usd: PLAN_INVITE_TIERS[id].monthlyUsd,
      available: available[id],
    })),
  });
}

export async function POST(request: Request) {
  const originBlock = assertSameOrigin(request);
  if (originBlock) return originBlock;

  const gate = await requireAdminCapability(request, "beta_invites");
  if (!gate.ok) return gate.response;

  let body: {
    action?: string;
    email?: string;
    tier?: string;
    count?: number;
  };
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON body" });
  }

  const action = (body.action ?? "send").trim().toLowerCase();

  if (action === "seed") {
    if (!isPlanInviteTierId(body.tier)) {
      return jsonError(request, 400, {
        code: "invalid_tier",
        message: "tier must be pro-beta, pro-plus, or plus",
      });
    }
    const count = Math.max(1, Math.min(100, Math.floor(Number(body.count) || 25)));
    const seeded = await seedPlanInviteCodes({ tierId: body.tier, count });
    if (!seeded.ok) {
      return jsonError(request, 500, {
        code: "seed_failed",
        message: seeded.detail || "Could not seed invite codes",
      });
    }
    const available = await countAllPlanInviteCodesLeft();
    return jsonOk(request, {
      ok: true,
      action: "seed",
      tier: body.tier,
      seeded: seeded.codes.length,
      sample: seeded.codes[0] ?? null,
      available,
    });
  }

  if (action !== "send") {
    return jsonError(request, 400, {
      code: "invalid_action",
      message: "action must be send or seed",
    });
  }

  if (!isPlanInviteTierId(body.tier)) {
    return jsonError(request, 400, {
      code: "invalid_tier",
      message: "tier must be pro-beta, pro-plus, or plus",
    });
  }

  const email = body.email?.trim() ?? "";
  if (!email) {
    return jsonError(request, 400, { code: "missing_email", message: "Email is required" });
  }

  const result = await sendPlanInviteToEmail({
    email,
    tierId: body.tier,
    adminEmail: gate.admin.email,
  });

  if (!result.ok) {
    const status =
      result.reason === "invalid_email"
        ? 400
        : result.reason === "no_codes"
          ? 409
          : result.reason === "email_not_configured" || result.reason === "not_configured"
            ? 503
            : 500;
    const message =
      result.reason === "invalid_email"
        ? "Enter a valid email address"
        : result.reason === "no_codes"
          ? "No unused invite codes left for this tier. Seed more codes first."
          : result.reason === "email_not_configured"
            ? "Email is not configured (ESI_RESEND_API_KEY + ESI_EMAIL_FROM)"
            : result.reason === "email_failed"
              ? "Could not send email. Try again."
              : "Could not send plan invite";
    return jsonError(request, status, {
      code: result.reason,
      message,
      details: result.detail,
    });
  }

  const available = await countAllPlanInviteCodesLeft();
  return jsonOk(request, {
    ok: true,
    action: "send",
    tier: result.tier,
    email,
    invite_code: result.invite.code,
    already: result.already,
    email_id: result.email_id,
    available,
  });
}
