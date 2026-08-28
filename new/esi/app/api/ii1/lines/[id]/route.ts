import { jsonError, jsonOk } from "@/lib/api/http-error";
import { getCurrentUser } from "@/lib/auth/session";
import { archiveShippedLine, getVisibleShippedLineForViewer, attachLineEngagementAndQuotes } from "@/lib/db/ii1-lines";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(request: Request, context: RouteContext) {
  const user = await getCurrentUser();
  if (!user) {
    return jsonError(request, 401, { code: "unauthorized", message: "Sign in required" });
  }
  const { id } = await context.params;
  const lineId = (id ?? "").trim();
  if (!lineId) {
    return jsonError(request, 400, { code: "invalid_id", message: "Need Line id" });
  }
  const line = await getVisibleShippedLineForViewer(lineId, user.id);
  if (!line) {
    return jsonError(request, 404, { code: "not_found", message: "Line not found" });
  }
  await attachLineEngagementAndQuotes([line], user.id);
  return jsonOk(request, { line });
}

export async function PATCH(request: Request, context: RouteContext) {
  const user = await getCurrentUser();
  if (!user) {
    return jsonError(request, 401, { code: "unauthorized", message: "Sign in required" });
  }

  const { id } = await context.params;
  const lineId = (id ?? "").trim();
  if (!lineId) {
    return jsonError(request, 400, { code: "invalid_id", message: "Need Line id" });
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON body" });
  }

  if (body.archive !== true) {
    return jsonError(request, 400, {
      code: "invalid_body",
      message: "Set archive: true to archive a Line",
    });
  }

  try {
    const line = await archiveShippedLine(lineId, user.id);
    return jsonOk(request, { line });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Could not archive Line";
    if (/not found/i.test(message)) {
      return jsonError(request, 404, { code: "not_found", message });
    }
    return jsonError(request, 503, { code: "archive_failed", message });
  }
}
