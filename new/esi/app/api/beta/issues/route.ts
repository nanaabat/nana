import { after } from "next/server";
import { jsonError, jsonOk } from "@/lib/api/http-error";
import { canAccessBetaHub } from "@/lib/beta/hub-access";
import { env } from "@/config/env";
import { getBetaCodeRequestByEmail } from "@/lib/db/beta-code-requests";
import {
  createProgramIssueDetailed,
  listProgramIssuesForEmail,
} from "@/lib/db/program-issues";
import {
  getIssueAttachmentsDbStatus,
  listAttachmentCountsByIssueIds,
  listIssueAttachments,
} from "@/lib/db/program-issue-attachments";
import { assertIssueCareWriteRateLimit } from "@/lib/issues/rate-limit";
import {
  isIssueCategory,
  isIssueEnvironment,
  isIssueProduct,
  isIssueSentiment,
  isIssueSeverity,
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

export async function GET(request: Request) {
  const access = await canAccessBetaHub();
  if (!access.ok || !access.email) {
    return jsonError(request, 403, {
      code: "forbidden",
      message: "Beta hub is for beta testers and staff",
    });
  }

  const url = new URL(request.url);
  const id = url.searchParams.get("id")?.trim();
  if (id) {
    const issues = await listProgramIssuesForEmail(access.email, 100);
    const issue = issues.find((i) => i.id === id);
    if (!issue) {
      return jsonError(request, 404, { code: "not_found", message: "Issue not found" });
    }
    const attachments = await listIssueAttachments(id, { withUrls: true });
    return jsonOk(request, { ok: true, issue, attachments });
  }

  const issues = await listProgramIssuesForEmail(access.email, 50);
  const counts = await listAttachmentCountsByIssueIds(issues.map((i) => i.id));
  return jsonOk(request, {
    ok: true,
    issues: issues.map((i) => ({
      ...i,
      attachment_count: counts.get(i.id) ?? 0,
    })),
    attachments_db: await getIssueAttachmentsDbStatus(),
  });
}

export async function POST(request: Request) {
  const access = await canAccessBetaHub();
  if (!access.ok || !access.email || !access.userId) {
    return jsonError(request, 403, {
      code: "forbidden",
      message: "Beta hub is for beta testers and staff",
    });
  }

  if (
    !assertIssueCareWriteRateLimit({
      request,
      kind: "issues",
      email: access.email,
      emailOnly: true,
      emailMaxPerMinute: 10,
    })
  ) {
    return jsonError(request, 429, {
      code: "rate_limited",
      message: "Too many report submissions: try again shortly",
    });
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON" });
  }

  const title = typeof body.title === "string" ? body.title.trim() : "";
  if (title.length < 3) {
    return jsonError(request, 400, {
      code: "title_required",
      message: "Title is required",
    });
  }

  const product =
    typeof body.product === "string" && isIssueProduct(body.product)
      ? body.product
      : "unknown";
  const category =
    typeof body.category === "string" && isIssueCategory(body.category)
      ? body.category
      : "bug";
  const severity =
    typeof body.severity === "string" && isIssueSeverity(body.severity)
      ? body.severity
      : "medium";
  const environment =
    typeof body.environment === "string" && isIssueEnvironment(body.environment)
      ? body.environment
      : "beta";
  const sentiment =
    typeof body.sentiment === "string" && isIssueSentiment(body.sentiment)
      ? body.sentiment
      : null;

  const requestRow = await getBetaCodeRequestByEmail(access.email);

  const stepsToReproduce =
    typeof body.stepsToReproduce === "string" ? body.stepsToReproduce.trim() : "";
  if (stepsToReproduce.length < 3) {
    return jsonError(request, 400, {
      code: "steps_required",
      message: "Add steps to reproduce (at least 3 characters).",
    });
  }

  const created = await createProgramIssueDetailed({
    reporterEmail: access.email,
    reporterName:
      (typeof body.name === "string" ? body.name : null) || requestRow?.name || null,
    reporterUserId: access.userId,
    reporterCohort: access.isStaff
      ? "team"
      : access.isLead
        ? "head_lead"
        : "beta",
    betaRequestId: requestRow?.id ?? null,
    source: "beta_hub",
    product,
    category,
    severity,
    environment,
    title,
    summary: typeof body.summary === "string" ? body.summary : null,
    expected: typeof body.expected === "string" ? body.expected : null,
    actual: typeof body.actual === "string" ? body.actual : null,
    stepsToReproduce,
    workaround: typeof body.workaround === "string" ? body.workaround : null,
    appVersion: typeof body.appVersion === "string" ? body.appVersion : null,
    platform: typeof body.platform === "string" ? body.platform : null,
    os: typeof body.os === "string" ? body.os : null,
    routeOrScreen: typeof body.routeOrScreen === "string" ? body.routeOrScreen : null,
    sentiment,
    feedbackNote: typeof body.feedbackNote === "string" ? body.feedbackNote : null,
  });

  const issue = created.issue;
  if (!issue) {
    const detail = created.error?.trim();
    return jsonError(request, 502, {
      code: "create_failed",
      message: detail
        ? `Could not save report: ${detail}`
        : "Could not save report. Please try again.",
      details: detail ? { db: detail } : undefined,
    });
  }

  after(() => {
    void (async () => {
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
    })();
  });

  return jsonOk(request, { ok: true, issue }, { status: 201 });
}
