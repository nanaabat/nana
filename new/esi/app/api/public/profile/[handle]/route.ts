import { jsonError, jsonOk } from "@/lib/api/http-error";
import { assertPublicIntakeRateLimit } from "@/lib/api/public-intake-rate-limit";
import {
  getProfileByHandle,
  listPublicMomentsForUser,
  listPublicProjectsForUser,
  toProfileApiResponse,
} from "@/lib/db/profiles";
import { getSocialCountsForUser } from "@/lib/db/social-edges";

type RouteContext = { params: Promise<{ handle: string }> };

export async function GET(request: Request, context: RouteContext) {
  if (
    !assertPublicIntakeRateLimit({
      request,
      kind: "public-profile",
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

    const [moments, publicProjects, socialCounts] = await Promise.all([
      listPublicMomentsForUser(row.user_id),
      listPublicProjectsForUser(row.user_id),
      getSocialCountsForUser(row.user_id).catch(() => ({
        friends: 0,
        haters: 0,
        lovers: 0,
        following: 0,
      })),
    ]);

    return jsonOk(request, {
      profile: toProfileApiResponse(row).public,
      moments,
      publicProjects,
      socialCounts,
      socialLists: {
        friends: "counts_only",
        haters: "counts_only",
        lovers: "counts_only",
        following: "usernames_allowed",
      },
    });
  } catch (e) {
    return jsonError(request, 503, {
      code: "public_profile_failed",
      message: e instanceof Error ? e.message : "Could not load profile",
    });
  }
}
