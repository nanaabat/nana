import { after } from "next/server";
import { jsonError, jsonOk } from "@/lib/api/http-error";
import { getCurrentUser } from "@/lib/auth/session";
import { env } from "@/config/env";
import { getBetaCodeRequestById } from "@/lib/db/beta-code-requests";
import { createProgramIssue } from "@/lib/db/program-issues";
import { verifyIssueFormToken } from "@/lib/issues/form-token";
import { assertIssueCareWriteRateLimit } from "@/lib/issues/rate-limit";
import {
  isIssueCategory,
  isIssueEnvironment,
  isIssueProduct,
  isIssueSeverity,
  isIssueSource,
  type IssueSource,
} from "@/lib/issues/types";
import {
  sendIssueAdminNotifyEmail,
  sendIssueReceivedEmail,
} from "@/lib/email/send-issue-care";

function adminNotifyRecipients(): string[] {
  return (env.ESI_ADMIN_EMAILS || "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

export async function POST(request: Request) {
  if (!assertIssueCareWriteRateLimit({ request, kind: "issues", ipMaxPerMinute: 20 })) {
    return jsonError(request, 429, {
      code: "rate_limited",
      message: "Too many report submissions — try again shortly",
    });
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON" });
  }

  const token = typeof body.token === "string" ? body.token : "";
  const tokenPayload = token ? verifyIssueFormToken(token) : null;
  const user = await getCurrentUser();
  const userEmail = user?.email?.trim().toLowerCase() || "";

  // Identity only from signed form token or authenticated session — never body.email.
  const reporterEmail = tokenPayload?.email || userEmail;

  if (!reporterEmail) {
    return jsonError(request, 401, {
      code: "auth_required",
      message: "Sign in or use a valid report link",
    });
  }

  if (
    !assertIssueCareWriteRateLimit({
      request,
      kind: "issues",
      email: reporterEmail,
      emailOnly: true,
      emailMaxPerMinute: 10,
    })
  ) {
    return jsonError(request, 429, {
      code: "rate_limited",
      message: "Too many report submissions for this email — try again shortly",
    });
  }

  if (tokenPayload && userEmail && tokenPayload.email !== userEmail) {
    return jsonError(request, 403, {
      code: "token_mismatch",
      message: "Report link does not match signed-in email",
    });
  }

  const nothingToReport = Boolean(body.nothingToReport);
  const title =
    nothingToReport ? "Nothing to report"
    : typeof body.title === "string" ? body.title.trim()
    : "";
  if (!nothingToReport && title.length < 3) {
    return jsonError(request, 400, {
      code: "title_required",
      message: "Title is required",
    });
  }

  const product =
    typeof body.product === "string" && isIssueProduct(body.product) ?
      body.product
    : "unknown";
  const category =
    typeof body.category === "string" && isIssueCategory(body.category) ?
      body.category
    : "bug";
  const severity =
    typeof body.severity === "string" && isIssueSeverity(body.severity) ?
      body.severity
    : "medium";
  const environment =
    typeof body.environment === "string" && isIssueEnvironment(body.environment) ?
      body.environment
    : "beta";
  const sourceRaw = typeof body.source === "string" ? body.source : "in_app";
  const source: IssueSource = isIssueSource(sourceRaw) ? sourceRaw : "in_app";

  const betaRequestId =
    tokenPayload?.betaRequestId ||
    (typeof body.betaRequestId === "string" ? body.betaRequestId : null);

  let requestRow = betaRequestId ? await getBetaCodeRequestById(betaRequestId) : null;
  if (!requestRow) {
    // Best-effort: find accepted request by email for linkage
    const { createSupabaseServiceRoleClient } = await import("@/lib/db/service-role");
    const admin = createSupabaseServiceRoleClient();
    if (admin) {
      const { data } = await admin
        .from("beta_code_requests")
        .select("id, email, name, status, discontinued_at, program_ends_at")
        .eq("email", reporterEmail)
        .eq("status", "accepted")
        .maybeSingle();
      if (data) requestRow = await getBetaCodeRequestById(String(data.id));
    }
  }

  if (
    !requestRow ||
    requestRow.status !== "accepted" ||
    requestRow.discontinued_at
  ) {
    return jsonError(request, 403, {
      code: "not_eligible",
      message: "Only active accepted beta testers can submit Issue Care reports",
    });
  }

  if (requestRow.email.trim().toLowerCase() !== reporterEmail) {
    return jsonError(request, 403, {
      code: "request_mismatch",
      message: "Beta request does not match reporter",
    });
  }

  const issue = await createProgramIssue({
    reporterEmail,
    reporterName:
      (typeof body.name === "string" ? body.name : null) ||
      requestRow?.name ||
      null,
    reporterUserId: user?.id ?? null,
    reporterCohort: "beta",
    betaRequestId: requestRow?.id ?? betaRequestId,
    source,
    product,
    category,
    severity,
    environment,
    title,
    summary: typeof body.summary === "string" ? body.summary : null,
    expected: typeof body.expected === "string" ? body.expected : null,
    actual: typeof body.actual === "string" ? body.actual : null,
    stepsToReproduce:
      typeof body.stepsToReproduce === "string" ? body.stepsToReproduce : null,
    workaround: typeof body.workaround === "string" ? body.workaround : null,
    appVersion: typeof body.appVersion === "string" ? body.appVersion : null,
    platform: typeof body.platform === "string" ? body.platform : null,
    os: typeof body.os === "string" ? body.os : null,
    routeOrScreen:
      typeof body.routeOrScreen === "string" ? body.routeOrScreen : null,
    nothingToReport,
  });

  if (!issue) {
    return jsonError(request, 502, {
      code: "create_failed",
      message: "Could not save report",
    });
  }

  after(() => {
    void (async () => {
      if (!issue.nothing_to_report) {
        await sendIssueReceivedEmail({
          email: issue.reporter_email,
          name: issue.reporter_name,
          title: issue.title,
          issueId: issue.id,
        });
        await sendIssueAdminNotifyEmail({
          to: adminNotifyRecipients(),
          title: issue.title,
          severity: issue.severity,
          environment: issue.environment,
          product: issue.product,
          reporterEmail: issue.reporter_email,
          issueId: issue.id,
          pinned: issue.pinned,
        });
      }
    })();
  });

  return jsonOk(request, { ok: true, issue }, { status: 201 });
}
