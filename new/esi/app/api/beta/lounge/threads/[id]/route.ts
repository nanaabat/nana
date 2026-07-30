import { jsonError, jsonOk } from "@/lib/api/http-error";
import { getBetaLoungeUserOrNull, isBetaLoungeStaff } from "@/lib/beta/require-lounge-access";
import {
  getBetaLoungeThread,
  listBetaLoungeReplies,
  replyWithDisplayName,
  resolveBetaLoungeThread,
  threadWithDisplayName,
} from "@/lib/db/beta-lounge";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(request: Request, context: RouteContext) {
  const user = await getBetaLoungeUserOrNull();
  if (!user) {
    return jsonError(request, 403, { code: "beta_required", message: "Active beta membership required" });
  }

  const { id } = await context.params;
  const thread = await getBetaLoungeThread(id);
  if (!thread) {
    return jsonError(request, 404, { code: "not_found", message: "Thread not found" });
  }

  const replies = await listBetaLoungeReplies(id);
  return jsonOk(request, {
    thread: threadWithDisplayName(thread),
    replies: replies.map(replyWithDisplayName),
  });
}

export async function PATCH(request: Request, context: RouteContext) {
  const user = await getBetaLoungeUserOrNull();
  if (!user) {
    return jsonError(request, 403, { code: "beta_required", message: "Active beta membership required" });
  }

  const isStaff = await isBetaLoungeStaff(user.email);
  if (!isStaff) {
    return jsonError(request, 403, { code: "forbidden", message: "Staff only" });
  }

  const { id } = await context.params;
  let body: { status?: string };
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON body" });
  }

  const status = body.status === "resolved" || body.status === "open" ? body.status : null;
  if (!status) {
    return jsonError(request, 400, { code: "invalid_status", message: "status must be open or resolved" });
  }

  const thread = await resolveBetaLoungeThread(id, user.id, status);
  if (!thread) {
    return jsonError(request, 404, { code: "not_found", message: "Thread not found" });
  }

  return jsonOk(request, { thread: threadWithDisplayName(thread) });
}
