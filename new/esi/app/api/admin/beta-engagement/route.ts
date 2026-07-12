import { jsonError, jsonOk } from "@/lib/api/http-error";
import { getAdminUserOrNull } from "@/lib/auth/require-admin";
import { listTesterEngagement } from "@/lib/db/beta-engagement";
import {
  sendManualReportPrompt,
  sendManualWeeklyCheckin,
} from "@/lib/issues/manual-prompt";

export async function GET(request: Request) {
  const admin = await getAdminUserOrNull();
  if (!admin) {
    return jsonError(request, 403, { code: "forbidden", message: "Admin required" });
  }
  const testers = await listTesterEngagement();
  return jsonOk(request, { ok: true, testers });
}

export async function POST(request: Request) {
  const admin = await getAdminUserOrNull();
  if (!admin) {
    return jsonError(request, 403, { code: "forbidden", message: "Admin required" });
  }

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
      adminEmail: admin.email,
    });
    if (!result.ok) {
      return jsonError(request, result.reason === "already_sent_today" ? 409 : 400, {
        code: result.reason,
        message: result.detail || result.reason,
      });
    }
    return jsonOk(request, {
      ok: true,
      stage: result.stage,
      resendId: result.resendId,
    });
  }

  if (action === "send_weekly_checkin") {
    const result = await sendManualWeeklyCheckin({
      betaRequestId,
      adminEmail: admin.email,
    });
    if (!result.ok) {
      return jsonError(request, result.reason === "already_sent_today" ? 409 : 400, {
        code: result.reason,
        message: result.detail || result.reason,
      });
    }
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
