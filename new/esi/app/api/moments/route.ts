import { jsonError, jsonOk } from "@/lib/api/http-error";
import { getCurrentUser } from "@/lib/auth/session";
import { ingestMomentMediaFile } from "@/lib/media/moment-media-ingest";
import {
  createProfileMoment,
  ensureProfileForUser,
  getProfileByUserId,
  listMomentsForUser,
  updateProfileForUser,
  updateProfileMoment,
} from "@/lib/db/profiles";
import { parseProcessDrafts, replaceMomentProcessStamps } from "@/lib/db/process-stamps";
import { II1_PROCESS_MAX_TYPES } from "@/lib/morpho/post-formats";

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
    const feedLayout = String(form.get("feedLayout") ?? "single") === "triptych" ? "triptych" : "single";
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

    const momentShell = await createProfileMoment({
      userId: user.id,
      kind: filesToEncode.length > 0 ? "media" : (kind as "media" | "project" | "live" | "behind"),
      visibility: resolvedVisibility,
      caption,
      projectId,
      mediaObjectPosition,
      feedLayout,
    });

    for (let i = 0; i < filesToEncode.length; i++) {
      const slideFile = filesToEncode[i]!;
      try {
        const result = await ingestMomentMediaFile(slideFile, user.id, momentShell.id);
        mediaSlides.push({
          url: result.mediaUrl,
          mediaKind: result.mediaKind,
          sortOrder: i,
        });
      } catch (err) {
        return jsonError(request, 400, {
          code: "file_too_large",
          message: err instanceof Error ? err.message : "Media must be under 3 MB.",
        });
      }
    }
    if (mediaSlides[0]) {
      mediaUrl = mediaSlides[0].url;
      mediaKind = mediaSlides[0].mediaKind;
    }

    // process_file_N = T1 face for step N.
    // process_cell_S_T = optional sparse cell (any lane) as draft.options.
    const enrichedProcessDrafts: unknown[] = [];
    for (let i = 0; i < rawProcessDrafts.length; i++) {
      const item = rawProcessDrafts[i];
      const row: Record<string, unknown> =
        item && typeof item === "object" ? { ...(item as Record<string, unknown>) } : {};
      const stepFile = form.get(`process_file_${i}`);
      if (stepFile instanceof File && stepFile.size > 0) {
        try {
          const result = await ingestMomentMediaFile(stepFile, user.id, momentShell.id);
          row.faceMediaUrl = result.mediaUrl;
          row.faceMediaKind = result.mediaKind;
        } catch (err) {
          return jsonError(request, 400, {
            code: "file_too_large",
            message: err instanceof Error ? err.message : "Media must be under 3 MB.",
          });
        }
      }

      const cellOptions: Array<{
        label: string;
        mediaUrl: string;
        mediaKind?: string;
        sortOrder: number;
      }> = [];
      for (let t = 0; t < II1_PROCESS_MAX_TYPES; t++) {
        const cellFile = form.get(`process_cell_${i}_${t}`);
        if (!(cellFile instanceof File) || cellFile.size <= 0) continue;
        try {
          const result = await ingestMomentMediaFile(cellFile, user.id, momentShell.id);
          cellOptions.push({
            label: `T${t + 1}`,
            mediaUrl: result.mediaUrl,
            mediaKind: result.mediaKind,
            sortOrder: t,
          });
          if (t === 0 && !row.faceMediaUrl) {
            row.faceMediaUrl = result.mediaUrl;
            row.faceMediaKind = result.mediaKind;
          }
        } catch (err) {
          return jsonError(request, 400, {
            code: "file_too_large",
            message: err instanceof Error ? err.message : "Media must be under 3 MB.",
          });
        }
      }
      if (cellOptions.length > 0) {
        row.options = cellOptions;
      }
      enrichedProcessDrafts.push(row);
    }

    const processDrafts = parseProcessDrafts(enrichedProcessDrafts);

    let moment =
      mediaUrl != null
        ? await updateProfileMoment(user.id, momentShell.id, {
            media_url: mediaUrl,
            media_kind: mediaKind,
          })
        : momentShell;
    if (mediaSlides.length > 1) {
      const admin = (await import("@/lib/db/service-role")).createSupabaseServiceRoleClient();
      const { slidesToJson } = await import("@/lib/db/moment-media-slides");
      if (admin) {
        await admin
          .from("esi_profile_moments")
          .update({ media_slides: slidesToJson(mediaSlides) })
          .eq("id", momentShell.id)
          .eq("user_id", user.id);
      }
    }

    // Persist a process board when at least one cell has media (1×1 boards scrub on II.I).
    const draftsWithOwnFace = processDrafts.filter(
      (d) => d.faceMediaUrl || d.options.some((o) => o.mediaUrl),
    ).length;
    const optionFaces = processDrafts.reduce((n, d) => n + d.options.filter((o) => o.mediaUrl).length, 0);
    const hasFallbackFace = processDrafts.some((d) => !d.faceMediaUrl && d.options.length === 0) && Boolean(mediaUrl);
    const totalFaces = Math.max(draftsWithOwnFace, optionFaces) + (hasFallbackFace ? 1 : 0);
    const wantBoard = processDrafts.length > 0 && totalFaces >= 1;

    if (wantBoard) {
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
