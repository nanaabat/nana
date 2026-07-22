import { jsonError, jsonOk } from "@/lib/api/http-error";
import { requireAdminCapability } from "@/lib/auth/require-capability";
import { recordAdminAccessEvent } from "@/lib/db/admin-access-events";
import {
  addProgramIssueComment,
  getProgramIssueById,
  listIssueComments,
  listProgramIssues,
  updateProgramIssueStatus,
} from "@/lib/db/program-issues";
import { listTesterEngagement } from "@/lib/db/beta-engagement";
import { isIssueStatus } from "@/lib/issues/types";
import {
  sendIssueCommentEmail,
  sendIssueFixedEmail,
} from "@/lib/email/send-issue-care";
import { after } from "next/server";

export async function GET(request: Request) {
  const gate = await requireAdminCapability(request, "issue_care");
  if (!gate.ok) return gate.response;
  const { admin } = gate;

  const url = new URL(request.url);
  const view = url.searchParams.get("view") || "issues";
  const issueId = url.searchParams.get("id");

  if (issueId) {
    const issue = await getProgramIssueById(issueId);
    if (!issue) {
      return jsonError(request, 404, { code: "not_found", message: "Issue not found" });
    }
    after(() => {
      void recordAdminAccessEvent({
        actorEmail: admin.email!,
        actorUserId: admin.id,
        action: "view_issue",
        resource: issueId,
      });
    });
    const comments = await listIssueComments(issueId);
    return jsonOk(request, { ok: true, issue, comments });
  }

  if (view === "testers") {
    const testers = await listTesterEngagement();
    after(() => {
      void recordAdminAccessEvent({
        actorEmail: admin.email!,
        actorUserId: admin.id,
        action: "view_engagement",
        resource: "accepted_testers",
        meta: { count: testers.length },
      });
    });
    return jsonOk(request, { ok: true, testers });
  }

  const issues = await listProgramIssues();
  after(() => {
    void recordAdminAccessEvent({
      actorEmail: admin.email!,
      actorUserId: admin.id,
      action: "view_issues",
      resource: "queue",
      meta: { count: issues.length },
    });
  });
  return jsonOk(request, { ok: true, issues });
}

export async function POST(request: Request) {
  const gate = await requireAdminCapability(request, "issue_care");
  if (!gate.ok) return gate.response;
  const { admin } = gate;

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON" });
  }

  const action = typeof body.action === "string" ? body.action : "";
  const issueId = typeof body.issueId === "string" ? body.issueId : "";
  if (!issueId) {
    return jsonError(request, 400, { code: "issue_required", message: "issueId required" });
  }

  const issue = await getProgramIssueById(issueId);
  if (!issue) {
    return jsonError(request, 404, { code: "not_found", message: "Issue not found" });
  }

  if (action === "status") {
    const status = typeof body.status === "string" ? body.status : "";
    if (!isIssueStatus(status)) {
      return jsonError(request, 400, { code: "invalid_status", message: "Invalid status" });
    }
    const updated = await updateProgramIssueStatus({
      id: issueId,
      status,
      actorEmail: admin.email,
      fixSummary: typeof body.fixSummary === "string" ? body.fixSummary : null,
      fixVersion: typeof body.fixVersion === "string" ? body.fixVersion : null,
    });
    if (!updated) {
      return jsonError(request, 502, { code: "update_failed", message: "Could not update" });
    }
    if (status === "fixed" && issue.status !== "fixed" && issue.reporter_email) {
      after(() => {
        void sendIssueFixedEmail({
          email: issue.reporter_email,
          name: issue.reporter_name,
          title: issue.title,
          issueId: issue.id,
          fixSummary: updated.fix_summary,
          fixVersion: updated.fix_version,
        });
      });
    }
    return jsonOk(request, { ok: true, issue: updated });
  }

  if (action === "comment") {
    const bodyText = typeof body.body === "string" ? body.body.trim() : "";
    if (bodyText.length < 1) {
      return jsonError(request, 400, { code: "body_required", message: "Comment required" });
    }
    const visibleToReporter = Boolean(body.visibleToReporter);
    const comment = await addProgramIssueComment({
      issueId,
      body: bodyText,
      authorEmail: admin.email,
      authorUserId: admin.id,
      visibleToReporter,
    });
    if (!comment) {
      return jsonError(request, 502, { code: "comment_failed", message: "Could not comment" });
    }
    if (visibleToReporter) {
      after(() => {
        void sendIssueCommentEmail({
          email: issue.reporter_email,
          name: issue.reporter_name,
          title: issue.title,
          comment: bodyText,
          issueId,
        });
      });
    }
    return jsonOk(request, { ok: true, comment });
  }

  return jsonError(request, 400, {
    code: "invalid_action",
    message: 'action must be "status" or "comment"',
  });
}
