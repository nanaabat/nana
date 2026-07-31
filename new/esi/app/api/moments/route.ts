import { jsonError, jsonOk } from "@/lib/api/http-error";
import { getCurrentUser } from "@/lib/auth/session";
import { fileToDataUrl } from "@/lib/media/form-file-data-url";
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
    const mediaSlides: Array<{ url: string; mediaKind: "photo" | "video"; sortOrder: number }> = [];

    const slideFiles = form.getAll("files").filter((f): f is File => f instanceof File && f.size > 0);
    const filesToEncode =
      slideFiles.length > 0 ? slideFiles.slice(0, 10) : file instanceof File && file.size > 0 ? [file] : [];

    for (let i = 0; i < filesToEncode.length; i++) {
      const slideFile = filesToEncode[i]!;
      try {
        const result = await fileToDataUrl(slideFile);
        mediaSlides.push({
          url: result.dataUrl,
          mediaKind: result.mediaKind,
          sortOrder: i,
        });
      } catch (err) {
        return jsonError(request, 400, {
          code: "file_too_large",
          message: err instanceof Error ? err.message : "Media must be under 2 MB.",
        });
      }
    }
    if (mediaSlides[0]) {
      mediaUrl = mediaSlides[0].url;
      mediaKind = mediaSlides[0].mediaKind;
    }

    const resolvedVisibility =
      visibilityRaw === "private"
        ? "private"
        : visibilityRaw === "followers"
          ? "followers"
          : visibilityRaw === "friends"
            ? "friends"
            : "public";

    let rawProcessDrafts: unknown[] = [];
    if (typeof processRaw === "string" && processRaw.trim()) {
      try {
        const parsed = JSON.parse(processRaw);
        rawProcessDrafts = Array.isArray(parsed) ? parsed : [];
      } catch {
        return jsonError(request, 400, {
          code: "invalid_process",
          message: "Process stamps must be valid JSON",
        });
      }
    }

    // Earlier steps come with their own photo (process_file_N); the final
    // step in the chain has no file and inherits the main upload as its face.
    const enrichedProcessDrafts: unknown[] = [];
    for (let i = 0; i < rawProcessDrafts.length; i++) {
      const item = rawProcessDrafts[i];
      const row: Record<string, unknown> =
        item && typeof item === "object" ? { ...(item as Record<string, unknown>) } : {};
      const stepFile = form.get(`process_file_${i}`);
      if (stepFile instanceof File && stepFile.size > 0) {
        try {
          const result = await fileToDataUrl(stepFile);
          row.faceMediaUrl = result.dataUrl;
          row.faceMediaKind = result.mediaKind;
        } catch (err) {
          return jsonError(request, 400, {
            code: "file_too_large",
            message: err instanceof Error ? err.message : "Media must be under 2 MB.",
          });
        }
      }
      enrichedProcessDrafts.push(row);
    }

    const processDrafts = parseProcessDrafts(enrichedProcessDrafts);

    const moment = await createProfileMoment({
      userId: user.id,
      kind: mediaUrl ? "media" : (kind as "media" | "project" | "live" | "behind"),
      visibility: resolvedVisibility,
      caption,
      projectId,
      mediaUrl,
      mediaKind,
      mediaSlides: mediaSlides.length > 0 ? mediaSlides : undefined,
      mediaObjectPosition,
    });

    // Single-photo posts write no process stamps (no rail on the card). Only
    // persist a chain when there are at least two real faces: an earlier
    // step's own photo plus the main upload it leads into.
    const draftsWithOwnFace = processDrafts.filter((d) => d.faceMediaUrl).length;
    const hasFallbackFace = processDrafts.some((d) => !d.faceMediaUrl) && Boolean(mediaUrl);
    const totalFaces = draftsWithOwnFace + (hasFallbackFace ? 1 : 0);

    if (processDrafts.length > 0 && totalFaces >= 2) {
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
    const message = e instanceof Error ? e.message : "Could not create moment";
    // Body / decode failures often surface before our size check completes.
    if (/too large|payload|413|entity too large/i.test(message)) {
      return jsonError(request, 413, {
        code: "file_too_large",
        message: "Media is too large for upload. Try a smaller photo or shorter clip.",
      });
    }
    return jsonError(request, 503, {
      code: "moment_create_failed",
      message,
    });
  }
}
