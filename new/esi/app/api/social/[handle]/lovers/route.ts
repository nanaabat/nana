import { jsonError, jsonOk } from "@/lib/api/http-error";
import { getCurrentUser } from "@/lib/auth/session";
import { getProfileByHandle } from "@/lib/db/profiles";
import { listLoverUsers } from "@/lib/db/social-edges";

type RouteContext = { params: Promise<{ handle: string }> };

/**
 * Owner-only lovers list. Identities only (never edge metadata).
 */
export async function GET(request: Request, context: RouteContext) {
  const user = await getCurrentUser();
  if (!user) {
    return jsonError(request, 401, { code: "unauthorized", message: "Sign in required" });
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
        code: "forbidden",
        message: "Lovers are private to the profile owner",
      });
    }

    const users = await listLoverUsers(row.user_id);
    const safe = users.map((u) => ({
      handle: u.handle,
      displayName: u.displayName,
      ...(u.avatarUrl ? { avatarUrl: u.avatarUrl } : {}),
    }));
    return jsonOk(request, { handle: row.handle, users: safe });
  } catch (e) {
    return jsonError(request, 503, {
      code: "social_lovers_failed",
      message: e instanceof Error ? e.message : "Could not load lovers",
    });
  }
}
