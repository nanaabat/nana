import { jsonError, jsonOk } from "@/lib/api/http-error";
import { assertPublicIntakeRateLimit } from "@/lib/api/public-intake-rate-limit";
import { getProfileByHandle } from "@/lib/db/profiles";
import { listFollowingUsers } from "@/lib/db/social-edges";

type RouteContext = { params: Promise<{ handle: string }> };

/** Following may reveal usernames (outgoing follows). Followers: see /followers (no kind). */
export async function GET(request: Request, context: RouteContext) {
  if (
    !assertPublicIntakeRateLimit({
      request,
      kind: "social-following",
      ipMaxPerMinute: 60,
    })
  ) {
    return jsonError(request, 429, {
      code: "rate_limited",
      message: "Too many requests",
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

    const users = await listFollowingUsers(row.user_id);
    return jsonOk(request, { handle: row.handle, users });
  } catch (e) {
    return jsonError(request, 503, {
      code: "social_following_failed",
      message: e instanceof Error ? e.message : "Could not load following",
    });
  }
}
