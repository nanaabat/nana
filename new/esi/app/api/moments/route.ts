import { jsonError, jsonOk } from "@/lib/api/http-error";
import { getCurrentUser } from "@/lib/auth/session";
import {
  createProfileMoment,
  ensureProfileForUser,
  getProfileByUserId,
  listMomentsForUser,
  updateProfileForUser,
} from "@/lib/db/profiles";
import { parseProcessDrafts, replaceMomentProcessStamps } from "@/lib/db/process-stamps";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return jsonError(request, 401, { code: "unauthorized", message: "Unauthorized" });
  }

  try {
    const moments = await listMomentsForUser(user.id);
    return jsonOk(request, { moments });
  } catch (e) {
    return jsonError(request, 503, {
      code: "moments_failed",
      message: e instanceof Error ? e.message : "Could not load moments",
    });
  }
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return jsonError(request, 401, { code: "unauthorized", message: "Unauthorized" });
  }

  try {
    await ensureProfileForUser(user);
    const form = await request.formData();
    const caption = String(form.get("caption") ?? "").trim();
    const visibilityRaw = String(form.get("visibility") ?? "public");
    const kind = String(form.get("kind") ?? "media");
    const projectId = form.get("projectId") ? String(form.get("projectId")) : undefined;
    const mediaObjectPosition = String(form.get("mediaObjectPosition") ?? "50% 50%").trim();
    const file = form.get("file");
    const processRaw = form.get("process");

    if (!caption) {
      return jsonError(request, 400, { code: "caption_required", message: "Caption is required" });
    }

    let mediaUrl: string | undefined;
    let mediaKind: "photo" | "video" | undefined;

    if (file instanceof File && file.size > 0) {
      if (file.size > 2 * 1024 * 1024) {
        return jsonError(request, 400, {
          code: "file_too_large",
          message: "Media must be under 2 MB.",
        });
      }
      const buffer = Buffer.from(await file.arrayBuffer());
      const mime = file.type || "application/octet-stream";
      mediaUrl = `data:${mime};base64,${buffer.toString("base64")}`;
      mediaKind = mime.startsWith("video/") ? "video" : "photo";
    }

    const resolvedVisibility =
      visibilityRaw === "private"
        ? "private"
        : visibilityRaw === "followers"
          ? "followers"
          : visibilityRaw === "friends"
            ? "friends"
            : "public";

    let processDrafts = parseProcessDrafts([]);
    if (typeof processRaw === "string" && processRaw.trim()) {
      try {
        processDrafts = parseProcessDrafts(JSON.parse(processRaw));
      } catch {
        return jsonError(request, 400, {
          code: "invalid_process",
          message: "Process stamps must be valid JSON",
        });
      }
    }

    const moment = await createProfileMoment({
      userId: user.id,
      kind: mediaUrl ? "media" : (kind as "media" | "project" | "live" | "behind"),
      visibility: resolvedVisibility,
      caption,
      projectId,
      mediaUrl,
      mediaKind,
      mediaObjectPosition,
    });

    if (processDrafts.length > 0) {
      try {
        const stamps = await replaceMomentProcessStamps({
          momentId: moment.id,
          ownerUserId: user.id,
          drafts: processDrafts,
          inheritMediaUrl: mediaUrl,
          inheritMediaKind: mediaKind,
        });
        moment.processStamps = stamps;
      } catch (err) {
        // Moment already created; stamps table may be unmigrated — keep post, empty process.
        console.error(
          "[moments] process stamps write failed",
          err instanceof Error ? err.message : err,
        );
        moment.processStamps = [];
      }
    }

    // Explore-visible posts mark onboarding complete (public + circle audiences).
    if (resolvedVisibility !== "private") {
      const profile = await getProfileByUserId(user.id);
      if (profile && !profile.onboarding_complete) {
        await updateProfileForUser(user.id, { onboarding_complete: true });
      }
    }

    return jsonOk(request, { moment }, { status: 201 });
  } catch (e) {
    return jsonError(request, 503, {
      code: "moment_create_failed",
      message: e instanceof Error ? e.message : "Could not create moment",
    });
  }
}
