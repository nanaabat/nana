import { jsonError, jsonOk } from "@/lib/api/http-error";
import { assertPublicIntakeRateLimit } from "@/lib/api/public-intake-rate-limit";
import { getProfileByHandle } from "@/lib/db/profiles";
import { getSocialCountsForUser } from "@/lib/db/social-edges";

type RouteContext = { params: Promise<{ handle: string }> };

/**
 * Public social counts — never member lists for friends/haters/lovers.
 * Followers usernames: /api/social/[handle]/followers (no kind).
 * Following usernames: /api/social/[handle]/following.
 */
export async function GET(request: Request, context: RouteContext) {
  if (
    !assertPublicIntakeRateLimit({
      request,
      kind: "social-counts",
      ipMaxPerMinute: 90,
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

    const counts = await getSocialCountsForUser(row.user_id);
    return jsonOk(request, {
      handle: row.handle,
      counts,
      /** Explicit privacy contract for clients */
      lists: {
        friends: "counts_only",
        haters: "counts_only",
        lovers: "counts_only",
        followers: "usernames_allowed_no_kind",
        following: "usernames_allowed",
      },
    });
  } catch (e) {
    return jsonError(request, 503, {
      code: "social_counts_failed",
      message: e instanceof Error ? e.message : "Could not load counts",
    });
  }
}
