import { after } from "next/server";
import { jsonError, jsonOk } from "@/lib/api/http-error";
import { requireAdminCapability } from "@/lib/auth/require-capability";
import { recordAdminAccessEvent } from "@/lib/db/admin-access-events";
import { listTesterEngagement } from "@/lib/db/beta-engagement";
import {
  sendManualReportPrompt,
  sendManualWeeklyCheckin,
} from "@/lib/issues/manual-prompt";

export async function GET(request: Request) {
  const gate = await requireAdminCapability(request, "issue_care");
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
  const gate = await requireAdminCapability(request, "issue_care");
  if (!gate.ok) return gate.response;
  const { admin } = gate;

  let body: { action?: string; betaRequestId?: string };
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON" });
  }

  const action = body.action?.trim();
  const betaRequestId = body.betaRequestId?.trim();
  if (!betaRequestId) {
    return jsonError(request, 400, {
      code: "beta_request_required",
      message: "betaRequestId required",
    });
  }

  if (action === "send_report_prompt") {
    const result = await sendManualReportPrompt({
      betaRequestId,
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
      betaRequestId,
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

  return jsonError(request, 400, {
    code: "invalid_action",
    message: 'action must be "send_report_prompt" or "send_weekly_checkin"',
  });
}
