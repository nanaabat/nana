import { jsonError, jsonOk } from "@/lib/api/http-error";
import { getCurrentUser } from "@/lib/auth/session";
import { recordMomentImpression } from "@/lib/db/moment-impressions";

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return jsonError(request, 401, { code: "unauthorized", message: "Unauthorized" });
  }

  try {
    const body = (await request.json().catch(() => ({}))) as {
      momentId?: string;
      dwellMs?: number;
    };
    const momentId = String(body.momentId ?? "").trim();
    if (!momentId || momentId.startsWith("ii1-demo-")) {
      return jsonError(request, 400, { code: "moment_required", message: "Moment id required" });
    }
    await recordMomentImpression({
      viewerUserId: user.id,
      momentId,
      dwellMs: typeof body.dwellMs === "number" ? body.dwellMs : 0,
    });
    return jsonOk(request, { ok: true });
  } catch (e) {
    return jsonError(request, 503, {
      code: "impression_failed",
      message: e instanceof Error ? e.message : "Could not record impression",
    });
  }
}
