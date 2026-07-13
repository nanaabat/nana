import { jsonError, jsonOk } from "@/lib/api/http-error";
import { requireAdminCapability } from "@/lib/auth/require-capability";
import { listBetaCodeRequests } from "@/lib/db/beta-code-requests";
import { listBetaHubIssues, getProgramIssueById, listIssueComments } from "@/lib/db/program-issues";
import {
  listAttachmentCountsByIssueIds,
  listIssueAttachments,
} from "@/lib/db/program-issue-attachments";
import { listLegalAcceptances } from "@/lib/db/legal-acceptances";
import { BETA_AGREEMENT } from "@/lib/legal/beta-program-agreements";

export async function GET(request: Request) {
  const gate = await requireAdminCapability(request, "issue_care");
  if (!gate.ok) {
    // Fall back to beta_testers so Growth/Testers admins can still see the hub.
    const alt = await requireAdminCapability(request, "beta_testers");
    if (!alt.ok) return gate.response;
  }

  const url = new URL(request.url);
  const id = url.searchParams.get("id")?.trim();
  if (id) {
    const issue = await getProgramIssueById(id);
    if (!issue) {
      return jsonError(request, 404, { code: "not_found", message: "Issue not found" });
    }
    const [comments, attachments] = await Promise.all([
      listIssueComments(id),
      listIssueAttachments(id, { withUrls: true }),
    ]);
    return jsonOk(request, { ok: true, issue, comments, attachments });
  }

  const [issues, requests, acceptances] = await Promise.all([
    listBetaHubIssues(100),
    listBetaCodeRequests(200).catch(() => null),
    listLegalAcceptances({ docSlug: BETA_AGREEMENT.slug, limit: 100 }),
  ]);

  const counts = await listAttachmentCountsByIssueIds(issues.map((i) => i.id));
  const pendingAgreements = (requests ?? []).filter(
    (r) =>
      (r.status === "pending" || r.status === "agreement_sent" || r.status === "accepted") &&
      !r.agreement_signed_at,
  );
  const signedAgreements = (requests ?? []).filter((r) => Boolean(r.agreement_signed_at));

  return jsonOk(request, {
    ok: true,
    issues: issues.map((i) => ({
      ...i,
      attachment_count: counts.get(i.id) ?? 0,
    })),
    agreement: {
      pending: pendingAgreements.map((r) => ({
        id: r.id,
        email: r.email,
        name: r.name,
        status: r.status,
        created_at: r.created_at,
      })),
      signed: signedAgreements.slice(0, 50).map((r) => ({
        id: r.id,
        email: r.email,
        name: r.name,
        status: r.status,
        agreement_signed_at: r.agreement_signed_at,
        agreement_version: r.agreement_version,
      })),
      legal_acceptances: acceptances.slice(0, 50),
      pending_count: pendingAgreements.length,
      signed_count: signedAgreements.length,
      new_issue_count: issues.filter(
        (i) => i.status === "open" || i.status === "triaging",
      ).length,
    },
  });
}
