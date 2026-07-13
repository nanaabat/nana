import { jsonError, jsonOk } from "@/lib/api/http-error";
import { assertPublicIntakeRateLimit } from "@/lib/api/public-intake-rate-limit";
import { getProfileByHandle } from "@/lib/db/profiles";
import { listFollowerUsers } from "@/lib/db/social-edges";

type RouteContext = { params: Promise<{ handle: string }> };

/**
 * Public followers list: people who marked this profile as friend|hater|lover.
 * Returns usernames only — never edge kind / H-L-F bucket.
 */
export async function GET(request: Request, context: RouteContext) {
  if (
    !assertPublicIntakeRateLimit({
      request,
      kind: "social-followers",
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

    const users = await listFollowerUsers(row.user_id);
    // Harden: strip any accidental kind/edge_type fields before respond.
    const safe = users.map((u) => ({
      handle: u.handle,
      displayName: u.displayName,
      ...(u.avatarUrl ? { avatarUrl: u.avatarUrl } : {}),
    }));
    return jsonOk(request, { handle: row.handle, users: safe });
  } catch (e) {
    return jsonError(request, 503, {
      code: "social_followers_failed",
      message: e instanceof Error ? e.message : "Could not load followers",
    });
  }
}
