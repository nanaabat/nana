import { jsonError, jsonOk } from "@/lib/api/http-error";
import { assertPublicIntakeRateLimit } from "@/lib/api/public-intake-rate-limit";
import {
  getProfileByHandle,
  listPublicMomentsForUser,
  listTaggedMomentsForUser,
  listPublicProjectsForUser,
  toProfileApiResponse,
} from "@/lib/db/profiles";
import { emptySocialCounts, getSocialCountsForUser } from "@/lib/db/social-edges";
import { userHasTimeMachineMark } from "@/lib/billing/time-machine-mark";
import {
  filterPublicMoments,
  filterPublicProfileFields,
  publicPayloadLeaksPrivate,
} from "@/lib/social/public-profile-filter";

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

    const [moments, taggedMoments, publicProjects, socialCounts, timeMachineMark] = await Promise.all([
      listPublicMomentsForUser(row.user_id),
      listTaggedMomentsForUser(row.user_id),
      listPublicProjectsForUser(row.user_id),
      getSocialCountsForUser(row.user_id).catch(() => emptySocialCounts()),
      userHasTimeMachineMark(row.user_id),
    ]);

    // Never return owner-only vault / studio fields on this public route.
    const profile = filterPublicProfileFields({
      ...(toProfileApiResponse(row).public as unknown as Record<string, unknown>),
      timeMachineMark,
    });
    const publicMoments = filterPublicMoments(
      moments as unknown as Array<Record<string, unknown>>,
    );

    const publicTagged = filterPublicMoments(
      taggedMoments as unknown as Array<Record<string, unknown>>,
    );

    const payload = {
      profile,
      moments: publicMoments,
      taggedMoments: publicTagged,
      publicProjects,
      socialCounts,
      socialLists: {
        friends: "counts_only" as const,
        haters: "counts_only" as const,
        lovers: "counts_only" as const,
        followers: "usernames_allowed_no_kind" as const,
        following: "usernames_allowed" as const,
        saved: "owner_only" as const,
        messages: "owner_only" as const,
      },
    };

    const leaks = publicPayloadLeaksPrivate(payload);
    if (leaks.length > 0) {
      console.error("[public/profile] blocked private leak keys", leaks);
      return jsonError(request, 500, {
        code: "public_profile_sanitized",
        message: "Could not load profile",
      });
    }

    return jsonOk(request, payload);
  } catch (e) {
    return jsonError(request, 503, {
      code: "public_profile_failed",
      message: e instanceof Error ? e.message : "Could not load profile",
    });
  }
}
