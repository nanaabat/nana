import { after } from "next/server";
import { jsonError, jsonOk } from "@/lib/api/http-error";
import { requireAdminCapability } from "@/lib/auth/require-capability";
import { recordAdminAccessEvent } from "@/lib/db/admin-access-events";
import {
  invalidateEngagementSnapshot,
  listTesterEngagement,
  refreshAllEngagementSnapshots,
} from "@/lib/db/beta-engagement";
import {
  sendManualLinkIdentity,
  sendManualReportPrompt,
  sendManualWeeklyCheckin,
} from "@/lib/issues/manual-prompt";

export async function GET(request: Request) {
  const gate = await requireAdminCapability(request, "beta_testers");
  if (!gate.ok) return gate.response;
  const { admin } = gate;

  const testers = await listTesterEngagement();
  after(() => {
    void recordAdminAccessEvent({
      actorEmail: admin.email!,
      actorUserId: admin.id,
      action: "view_engagement",
      resource: "beta_engagement",
      meta: { count: testers.length },
    });
  });
  return jsonOk(request, { ok: true, testers });
}

export async function POST(request: Request) {
  const gate = await requireAdminCapability(request, "beta_testers");
  if (!gate.ok) return gate.response;
  const { admin } = gate;

  let body: { action?: string; betaRequestId?: string; email?: string };
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON" });
  }

  const action = body.action?.trim();

  if (action === "refresh_engagement") {
    const result = await refreshAllEngagementSnapshots();
    return jsonOk(request, { ok: true, refreshed: result.count });
  }

  const betaRequestId = body.betaRequestId?.trim();
  if (!betaRequestId && action !== "refresh_engagement") {
    return jsonError(request, 400, {
      code: "beta_request_required",
      message: "betaRequestId required",
    });
  }

  if (action === "send_report_prompt") {
    const result = await sendManualReportPrompt({
      betaRequestId: betaRequestId!,
      adminEmail: admin.email!,
    });
    if (!result.ok) {
      return jsonError(request, result.reason === "already_sent_today" ? 409 : 400, {
        code: result.reason,
        message: result.detail || result.reason,
      });
    }
    after(() => {
      void recordAdminAccessEvent({
        actorEmail: admin.email!,
        actorUserId: admin.id,
        action: "send_report_prompt",
        resource: betaRequestId,
      });
    });
    return jsonOk(request, {
      ok: true,
      stage: result.stage,
      resendId: result.resendId,
    });
  }

  if (action === "send_weekly_checkin") {
    const result = await sendManualWeeklyCheckin({
      betaRequestId: betaRequestId!,
      adminEmail: admin.email!,
    });
    if (!result.ok) {
      return jsonError(request, result.reason === "already_sent_today" ? 409 : 400, {
        code: result.reason,
        message: result.detail || result.reason,
      });
    }
    after(() => {
      void recordAdminAccessEvent({
        actorEmail: admin.email!,
        actorUserId: admin.id,
        action: "send_weekly_checkin",
        resource: betaRequestId,
      });
    });
    return jsonOk(request, {
      ok: true,
      stage: result.stage,
      resendId: result.resendId,
    });
  }

  if (action === "nudge_sign_in" || action === "link_identity") {
    const result = await sendManualLinkIdentity({
      betaRequestId: betaRequestId!,
      adminEmail: admin.email!,
    });
    if (!result.ok) {
      const status =
        result.reason === "already_sent_today" || result.reason === "already_linked"
          ? 409
          : 400;
      return jsonError(request, status, {
        code: result.reason,
        message: result.detail || result.reason,
      });
    }
    if (body.email) {
      await invalidateEngagementSnapshot(body.email);
    }
    after(() => {
      void recordAdminAccessEvent({
        actorEmail: admin.email!,
        actorUserId: admin.id,
        action: "nudge_sign_in",
        resource: betaRequestId,
      });
    });
    return jsonOk(request, {
      ok: true,
      stage: result.stage,
      resendId: result.resendId,
    });
  }

  return jsonError(request, 400, {
    code: "invalid_action",
    message:
      'action must be "send_report_prompt", "send_weekly_checkin", "nudge_sign_in", or "refresh_engagement"',
  });
}
