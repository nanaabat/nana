import { getPublicProfileByHandle } from "@/lib/db/profiles";
import { jsonError, jsonOk } from "@/lib/api/http-error";

type RouteContext = { params: Promise<{ handle: string }> };

export async function GET(request: Request, context: RouteContext) {
  const { handle } = await context.params;

  try {
    const payload = await getPublicProfileByHandle(handle);
    if (!payload) {
      return jsonError(request, 404, { code: "profile_not_found", message: "Profile not found" });
    }

    return jsonOk(request, {
      profile: {
        handle: payload.profile.handle,
        displayName: payload.profile.displayName,
        bio: payload.profile.bio,
        tagline: payload.profile.tagline,
        avatarUrl: payload.profile.avatarUrl ?? undefined,
      },
      moments: payload.moments,
      publicProjects: payload.publicProjects,
      publicUrl: `/u/${payload.profile.handle}`,
    });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Failed to load public profile";
    return jsonError(request, 500, { code: "public_profile_failed", message });
  }
}
