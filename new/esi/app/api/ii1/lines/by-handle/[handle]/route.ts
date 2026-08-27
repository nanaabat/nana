import { jsonError, jsonOk } from "@/lib/api/http-error";
import { getCurrentUser } from "@/lib/auth/session";
import { listShippedLinesByHandle } from "@/lib/db/ii1-lines";

type RouteContext = { params: Promise<{ handle: string }> };

export async function GET(request: Request, context: RouteContext) {
  const user = await getCurrentUser();
  const { handle: raw } = await context.params;
  const handle = (raw ?? "").replace(/^@/, "").trim();
  if (!handle) {
    return jsonError(request, 400, { code: "handle_required", message: "handle required" });
  }

  const url = new URL(request.url);
  const includeInactive = url.searchParams.get("includeInactive") === "1";

  try {
    const { lines, profileUserId } = await listShippedLinesByHandle({
      handle,
      viewerUserId: user?.id ?? null,
      includeInactive: includeInactive && user?.id != null,
    });
    const isOwner = Boolean(user?.id && user.id === profileUserId);
    return jsonOk(request, {
      handle,
      lines: isOwner || !includeInactive ? lines : lines.filter((l) => l.active),
      isOwner,
    });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Could not load Lines";
    if (/not found/i.test(message)) {
      return jsonError(request, 404, { code: "not_found", message });
    }
    return jsonError(request, 503, { code: "lines_failed", message });
  }
}
