import { jsonError, jsonOk } from "@/lib/api/http-error";
import { getCurrentUser } from "@/lib/auth/session";
import { listSavedIds } from "@/lib/db/ii1-engagement";
import { getProfileByHandle } from "@/lib/db/profiles";

type RouteContext = { params: Promise<{ handle: string }> };

/**
 * Saved tab is owner-only. Non-owners (and anon) get 401/403 — never another user's saves.
 */
export async function GET(request: Request, context: RouteContext) {
  const user = await getCurrentUser();
  if (!user) {
    return jsonError(request, 401, {
      code: "unauthorized",
      message: "Sign in to view your saved posts",
    });
  }

  const { handle } = await context.params;
  if (!handle?.trim()) {
    return jsonError(request, 400, { code: "handle_required", message: "Handle required" });
  }

  try {
    const row = await getProfileByHandle(handle);
    if (!row) {
      return jsonError(request, 404, { code: "not_found", message: "Profile not found" });
    }

    if (row.user_id !== user.id) {
      return jsonError(request, 403, {
        code: "saved_private",
        message: "Saved posts are private to the profile owner",
      });
    }

    const saved = await listSavedIds(user.id);
    return jsonOk(request, { handle: row.handle, saved });
  } catch (e) {
    return jsonError(request, 503, {
      code: "saved_failed",
      message: e instanceof Error ? e.message : "Could not load saved posts",
    });
  }
}
