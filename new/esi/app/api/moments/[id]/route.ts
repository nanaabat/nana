import { jsonError, jsonOk } from "@/lib/api/http-error";
import { getCurrentUser } from "@/lib/auth/session";
import { deleteProfileMoment, loadMomentsByIds, updateProfileMoment, getProfileByUserId, updateProfileForUser } from "@/lib/db/profiles";
import { audienceToVisibility } from "@/types/profile";

type RouteContext = { params: Promise<{ id: string }> };

function momentReadableByViewer(
  moment: { userId?: string; visibility: string },
  viewerId: string | null,
): boolean {
  const isOwner = Boolean(viewerId && moment.userId === viewerId);
  if (isOwner) return true;
  return moment.visibility === "public" || moment.visibility === "followers" || moment.visibility === "friends";
}

export async function GET(request: Request, context: RouteContext) {
  const user = await getCurrentUser();
  const { id } = await context.params;
  if (!id?.trim()) {
    return jsonError(request, 400, { code: "id_required", message: "Moment id required" });
  }

  try {
    const [moment] = await loadMomentsByIds([id.trim()]);
    if (!moment) {
      return jsonError(request, 404, { code: "not_found", message: "Post not found" });
    }
    if (!momentReadableByViewer(moment, user?.id ?? null)) {
      return jsonError(request, 403, { code: "forbidden", message: "You cannot view this post" });
    }

    let forkParent: {
      id: string;
      handle?: string;
      displayName?: string;
      caption?: string;
      avatarUrl?: string;
    } | null = null;
    if (moment.forkParentMomentId) {
      const [parent] = await loadMomentsByIds([moment.forkParentMomentId]);
      if (parent) {
        forkParent = {
          id: parent.id,
          handle: parent.author?.handle ?? moment.forkParentAuthor?.handle,
          displayName: parent.author?.displayName ?? moment.forkParentAuthor?.displayName,
          caption: parent.caption,
          avatarUrl: parent.author?.avatarUrl ?? moment.forkParentAuthor?.avatarUrl,
        };
      }
    }

    return jsonOk(request, { moment, forkParent });
  } catch (e) {
    return jsonError(request, 503, {
      code: "moment_load_failed",
      message: e instanceof Error ? e.message : "Could not load moment",
    });
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  const user = await getCurrentUser();
  if (!user) {
    return jsonError(request, 401, { code: "unauthorized", message: "Unauthorized" });
  }

  const { id } = await context.params;
  if (!id?.trim()) {
    return jsonError(request, 400, { code: "id_required", message: "Moment id required" });
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON body" });
  }

  try {
    const [existing] = await loadMomentsByIds([id.trim()]);
    if (!existing || existing.userId !== user.id) {
      return jsonError(request, 404, { code: "not_found", message: "Post not found" });
    }

    const visibilityRaw = body.visibility;
    let visibility: ReturnType<typeof audienceToVisibility> | undefined;
    if (visibilityRaw === "public" || visibilityRaw === "private") {
      visibility = visibilityRaw;
    } else if (visibilityRaw === "everyone") {
      visibility = "public";
    } else if (visibilityRaw === "followers" || visibilityRaw === "friends") {
      visibility = visibilityRaw;
    }

    const moment = await updateProfileMoment(user.id, id, {
      media_object_position:
        typeof body.mediaObjectPosition === "string" ? body.mediaObjectPosition : undefined,
      feed_layout:
        body.feedLayout === "single" || body.feedLayout === "triptych" ? body.feedLayout : undefined,
      caption: typeof body.caption === "string" ? body.caption : undefined,
      visibility,
      archived: typeof body.archived === "boolean" ? body.archived : undefined,
      pinned: typeof body.pinned === "boolean" ? body.pinned : undefined,
    });

    if (visibility === "public" || visibility === "followers" || visibility === "friends") {
      const profile = await getProfileByUserId(user.id);
      if (profile && !profile.onboarding_complete) {
        await updateProfileForUser(user.id, { onboarding_complete: true });
      }
    }

    return jsonOk(request, { moment });
  } catch (e) {
    return jsonError(request, 503, {
      code: "moment_update_failed",
      message: e instanceof Error ? e.message : "Could not update moment",
    });
  }
}

/** Hard delete kept for admin/tools. II.I product UI archives instead. */
export async function DELETE(request: Request, context: RouteContext) {
  const user = await getCurrentUser();
  if (!user) {
    return jsonError(request, 401, { code: "unauthorized", message: "Unauthorized" });
  }

  const { id } = await context.params;
  if (!id?.trim()) {
    return jsonError(request, 400, { code: "id_required", message: "Moment id required" });
  }

  try {
    await deleteProfileMoment(user.id, id);
    return jsonOk(request, { ok: true });
  } catch (e) {
    return jsonError(request, 503, {
      code: "moment_delete_failed",
      message: e instanceof Error ? e.message : "Could not delete moment",
    });
  }
}
