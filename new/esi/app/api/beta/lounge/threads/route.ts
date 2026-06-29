import { jsonError, jsonOk } from "@/lib/api/http-error";
import { isBetaLoungeKind } from "@/lib/beta/lounge-kinds";
import { getBetaLoungeUserOrNull, isBetaLoungeStaff } from "@/lib/beta/require-lounge-access";
import {
  createBetaLoungeThread,
  listBetaLoungeThreads,
  replyWithDisplayName,
  threadWithDisplayName,
} from "@/lib/db/beta-lounge";

export async function GET(request: Request) {
  const user = await getBetaLoungeUserOrNull();
  if (!user) {
    return jsonError(request, 403, {
      code: "beta_required",
      message: "Active beta membership required",
    });
  }

  const url = new URL(request.url);
  const kind = url.searchParams.get("kind")?.trim();
  const status = url.searchParams.get("status")?.trim();

  const threads = await listBetaLoungeThreads({
    kind: kind && isBetaLoungeKind(kind) ? kind : undefined,
    status: status === "open" || status === "resolved" ? status : undefined,
  });

  return jsonOk(request, {
    threads: threads.map(threadWithDisplayName),
  });
}

export async function POST(request: Request) {
  const user = await getBetaLoungeUserOrNull();
  if (!user?.email) {
    return jsonError(request, 403, {
      code: "beta_required",
      message: "Active beta membership required",
    });
  }

  let body: { kind?: string; title?: string; body?: string };
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON body" });
  }

  const kind = body.kind?.trim() ?? "general";
  const title = body.title?.trim();
  const text = body.body?.trim();

  if (!isBetaLoungeKind(kind)) {
    return jsonError(request, 400, { code: "invalid_kind", message: "Invalid thread kind" });
  }
  if (!title || title.length < 4) {
    return jsonError(request, 400, { code: "title_required", message: "Title is required" });
  }
  if (!text || text.length < 10) {
    return jsonError(request, 400, {
      code: "body_required",
      message: "Describe the issue (at least 10 characters)",
    });
  }

  const thread = await createBetaLoungeThread({
    author_user_id: user.id,
    author_email: user.email,
    kind,
    title,
    body: text,
  });

  return jsonOk(request, { thread: threadWithDisplayName(thread) }, { status: 201 });
}
