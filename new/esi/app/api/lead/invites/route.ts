import { jsonError, jsonOk } from "@/lib/api/http-error";
import { getCurrentUser } from "@/lib/auth/session";
import { canAccessMiniapp } from "@/lib/db/program-miniapp-access";
import { listHeadLeads } from "@/lib/db/head-lead-payouts";
import {
  listLeadCohortInvites,
  revokeInviteCode,
  sendInviteToRecruit,
} from "@/lib/db/lead-invites";

async function resolveLeadForUser(email: string) {
  const leads = await listHeadLeads();
  return leads.find((l) => l.email.toLowerCase() === email.toLowerCase()) ?? null;
}

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user?.email) {
    return jsonError(request, 401, { code: "unauthorized", message: "Sign in required" });
  }
  const access = await canAccessMiniapp("lead-portal", user.email);
  if (!access.allowed) {
    return jsonError(request, 403, { code: "forbidden", message: "Head Lead portal only" });
  }

  const lead = await resolveLeadForUser(user.email);
  if (!lead || lead.cohort_id === "—") {
    return jsonError(request, 404, {
      code: "no_roster",
      message: "No Head Lead roster / cohort yet. Ask admin to Accept your application.",
    });
  }

  const invites = await listLeadCohortInvites(lead.cohort_id);
  return jsonOk(request, {
    cohort_id: lead.cohort_id,
    available: invites.available,
    redeemed: invites.redeemed,
    revoked: invites.revoked,
    total: invites.total,
    /** Sent codes the lead can see (for testing + follow-up). */
    sent: invites.assigned.map((row) => ({
      id: row.id,
      code: row.code,
      email: row.assigned_email,
      sent_at: row.assigned_at,
      redeemed: Boolean(row.redeemed_by),
      redeemed_at: row.redeemed_at,
      revoked: Boolean(row.revoked_at),
    })),
  });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user?.email) {
    return jsonError(request, 401, { code: "unauthorized", message: "Sign in required" });
  }
  const access = await canAccessMiniapp("lead-portal", user.email);
  if (!access.allowed) {
    return jsonError(request, 403, { code: "forbidden", message: "Head Lead portal only" });
  }

  const lead = await resolveLeadForUser(user.email);
  if (!lead || lead.cohort_id === "—") {
    return jsonError(request, 404, {
      code: "no_roster",
      message: "No Head Lead roster / cohort yet",
    });
  }

  let body: {
    action?: "send" | "revoke";
    email?: string;
    name?: string;
    invite_id?: string;
  };
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON body" });
  }

  if (body.action === "revoke") {
    if (!body.invite_id?.trim()) {
      return jsonError(request, 400, { code: "missing_id", message: "invite_id required" });
    }
    const result = await revokeInviteCode({
      inviteId: body.invite_id.trim(),
      cohortId: lead.cohort_id,
      leadId: lead.id,
    });
    if (!result.ok) {
      return jsonError(request, result.reason === "already_redeemed" ? 409 : 400, {
        code: result.reason,
        message:
          result.reason === "already_redeemed"
            ? "That code was already used at checkout"
            : result.detail ?? "Could not revoke code",
      });
    }
    return jsonOk(request, { ok: true, invite: result.invite });
  }

  // default: send
  const result = await sendInviteToRecruit({
    leadId: lead.id,
    cohortId: lead.cohort_id,
    leadName: lead.display_name,
    recruitEmail: body.email ?? "",
    recruitName: body.name,
  });

  if (!result.ok) {
    const status =
      result.reason === "no_codes"
        ? 503
        : result.reason === "not_configured"
          ? 503
          : result.reason === "email_failed"
            ? 502
            : 400;
    return jsonError(request, status, {
      code: result.reason,
      message:
        result.reason === "no_codes"
          ? "No unused invite codes left in your cohort"
          : result.reason === "invalid_email"
            ? "Enter a valid recruit email"
            : result.detail ?? "Could not send invite",
    });
  }

  return jsonOk(request, {
    ok: true,
    code: result.invite.code,
    email: result.invite.assigned_email,
    email_id: result.email_id,
    already: Boolean(result.already),
    checkout_hint: `/checkout?invite=${encodeURIComponent(result.invite.code)}`,
  });
}
