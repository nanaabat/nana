import { jsonError, jsonOk } from "@/lib/api/http-error";
import { getBetaLoungeUserOrNull, isBetaLoungeStaff } from "@/lib/beta/require-lounge-access";
import {
  createBetaLoungeReply,
  getBetaLoungeThread,
  replyWithDisplayName,
} from "@/lib/db/beta-lounge";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: RouteContext) {
  const user = await getBetaLoungeUserOrNull();
  if (!user?.email) {
    return jsonError(request, 403, { code: "beta_required", message: "Active beta membership required" });
  }

  const { id } = await context.params;
  const thread = await getBetaLoungeThread(id);
  if (!thread) {
    return jsonError(request, 404, { code: "not_found", message: "Thread not found" });
  }

  let body: { body?: string };
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON body" });
  }

  const text = body.body?.trim();
  if (!text || text.length < 2) {
    return jsonError(request, 400, { code: "body_required", message: "Reply cannot be empty" });
  }

  const isStaff = await isBetaLoungeStaff(user.email);
  const reply = await createBetaLoungeReply({
    thread_id: id,
    author_user_id: user.id,
    author_email: user.email,
    body: text,
    is_staff: isStaff,
  });

  return jsonOk(request, { reply: replyWithDisplayName(reply) }, { status: 201 });
}
