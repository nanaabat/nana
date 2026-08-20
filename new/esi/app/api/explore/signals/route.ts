import { jsonError, jsonOk } from "@/lib/api/http-error";
import { getCurrentUser } from "@/lib/auth/session";
import { recordFeedViewerSignal } from "@/lib/db/feed-viewer-taste";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";

/** Record more/less like this for For You ranking (private, not a public stance). */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return jsonError(request, 401, { code: "unauthorized", message: "Unauthorized" });
  }

  try {
    const body = (await request.json().catch(() => ({}))) as {
      momentId?: string;
      signal?: string;
    };
    const momentId = String(body.momentId ?? "").trim();
    const signal = body.signal === "more" ? "more" : body.signal === "less" ? "less" : null;
    if (!momentId || !signal) {
      return jsonError(request, 400, {
        code: "invalid_signal",
        message: "momentId and signal (more|less) required",
      });
    }

    const admin = createSupabaseServiceRoleClient();
    if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");
    const { data: moment, error } = await admin
      .from("esi_profile_moments")
      .select("id, user_id")
      .eq("id", momentId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!moment) {
      return jsonError(request, 404, { code: "not_found", message: "Post not found" });
    }

    await recordFeedViewerSignal({
      viewerUserId: user.id,
      momentId,
      authorUserId: String(moment.user_id),
      signal,
    });

    return jsonOk(request, { ok: true, signal });
  } catch (e) {
    return jsonError(request, 503, {
      code: "signal_failed",
      message: e instanceof Error ? e.message : "Could not record signal",
    });
  }
}
