import { jsonError, jsonOk } from "@/lib/api/http-error";
import { canAccessBetaHub } from "@/lib/beta/hub-access";
import { getProgramIssueById } from "@/lib/db/program-issues";
import {
  ISSUE_ATTACHMENT_VIDEO_MAX_BYTES,
  uploadProgramIssueAttachment,
} from "@/lib/db/program-issue-attachments";
import { assertIssueCareWriteRateLimit } from "@/lib/issues/rate-limit";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: RouteContext) {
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
      emailMaxPerMinute: 20,
    })
  ) {
    return jsonError(request, 429, {
      code: "rate_limited",
      message: "Too many uploads: try again shortly",
    });
  }

  const { id: issueId } = await context.params;
  const issue = await getProgramIssueById(issueId);
  if (!issue) {
    return jsonError(request, 404, { code: "not_found", message: "Issue not found" });
  }
  if (issue.reporter_email !== access.email && !access.isStaff) {
    return jsonError(request, 403, {
      code: "forbidden",
      message: "You can only attach files to your own reports",
    });
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return jsonError(request, 400, {
      code: "invalid_form",
      message: "Expected multipart form data",
    });
  }

  const file = form.get("file");
  if (!(file instanceof File)) {
    return jsonError(request, 400, {
      code: "validation_error",
      message: "file is required",
    });
  }
  if (file.size > ISSUE_ATTACHMENT_VIDEO_MAX_BYTES) {
    return jsonError(request, 400, {
      code: "file_too_large",
      message: "File must be 100 MB or smaller (Instagram limit)",
    });
  }

  try {
    const bytes = await file.arrayBuffer();
    const uploaded = await uploadProgramIssueAttachment({
      issueId,
      bytes,
      contentType: file.type || "application/octet-stream",
      originalFilename: file.name,
      uploaderUserId: access.userId,
      uploaderEmail: access.email,
    });
    return jsonOk(request, { ok: true, attachment: uploaded }, { status: 201 });
  } catch (e) {
    return jsonError(request, 400, {
      code: "upload_failed",
      message: e instanceof Error ? e.message : "Upload failed",
    });
  }
}
