import { jsonError, jsonOk } from "@/lib/api/http-error";
import { getCurrentUser } from "@/lib/auth/session";
import { ingestMomentMediaFile } from "@/lib/media/moment-media-ingest";
import { readMomentMediaInput } from "@/lib/media/moment-media-from-form";
import {
  createProfileMoment,
  deleteProfileMoment,
  ensureProfileForUser,
  getProfileByUserId,
  listMomentsForUser,
  updateProfileForUser,
  updateProfileMoment,
} from "@/lib/db/profiles";
import { parseProcessDrafts, replaceMomentProcessStamps } from "@/lib/db/process-stamps";
import { bindIi1CadVault, ii1CreateNeedsPaidPlan, requireIi1CadAttachAccess } from "@/lib/ii1/cad-attach";
import { II1_PROCESS_MAX_TYPES, normalizeIi1Aspect } from "@/lib/morpho/post-formats";
import { normalizeIi1Collage } from "@/lib/morpho/triptych-layout";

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
    const requestedProjectId = form.get("projectId") ? String(form.get("projectId")) : undefined;
    const createCadVault =
      String(form.get("create_cad_vault") ?? "").trim() === "1" ||
      String(form.get("createCadVault") ?? "").trim() === "1";
    const mediaObjectPosition = String(form.get("mediaObjectPosition") ?? "50% 50%").trim();
    const feedLayout = String(form.get("feedLayout") ?? "single") === "triptych" ? "triptych" : "single";
    const collage = normalizeIi1Collage(String(form.get("collage") ?? "ribbon"));
    const aspect = normalizeIi1Aspect(String(form.get("aspect") ?? "portrait"));
    const cadSheetKey = String(form.get("cad_sheet_key") ?? "").trim();
    const file = form.get("file");
    const fileRef = form.get("file_ref");
    const processRaw = form.get("process");

    if (ii1CreateNeedsPaidPlan({
      projectId: requestedProjectId,
      createVault: createCadVault,
      kind,
    })) {
      const paid = await requireIi1CadAttachAccess({ userId: user.id, email: user.email });
      if (!paid.ok) {
        return jsonError(request, paid.status, { code: paid.code, message: paid.error });
      }
    }

    const cadBind = await bindIi1CadVault({
      user,
      projectId: requestedProjectId,
      createVault: createCadVault,
      caption,
    });
    if (!cadBind.ok) {
      return jsonError(request, cadBind.status, {
        code: cadBind.code,
        message: cadBind.message,
      });
    }
    const projectId = cadBind.projectId;

    let mediaUrl: string | undefined;
    let mediaKind: "photo" | "video" | undefined;
    const mediaSlides: Array<{ url: string; mediaKind: "photo" | "video"; sortOrder: number }> = [];

    const slideFiles = form.getAll("files").filter((f): f is File => f instanceof File && f.size > 0);
    const hasCoverFile = file instanceof File && file.size > 0;
    const hasCoverRef =
      typeof fileRef === "string" &&
      fileRef.trim().length > 0 &&
      (fileRef.trim().startsWith("s3m:") ||
        fileRef.trim().startsWith("mm:") ||
        fileRef.includes("/"));
    const filesToEncode =
      slideFiles.length > 0 ? slideFiles.slice(0, 10) : hasCoverFile ? [file] : [];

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
      kind:
        filesToEncode.length > 0 || hasCoverRef || rawProcessDrafts.length > 0
          ? "media"
          : (kind as "media" | "project" | "live" | "behind"),
      visibility: resolvedVisibility,
      caption,
      projectId,
      mediaObjectPosition,
      feedLayout,
      collage,
      aspect,
      cadSheetKey: cadSheetKey || undefined,
    });

    const abortShell = async (status: number, code: string, message: string) => {
      try {
        await deleteProfileMoment(user.id, momentShell.id);
      } catch {
        /* best-effort cleanup */
      }
      return jsonError(request, status, { code, message });
    };

    try {
      const cover = await readMomentMediaInput({
        form,
        fileKey: "file",
        refKey: "file_ref",
        kindKey: "file_kind",
        userId: user.id,
        momentId: momentShell.id,
      });
      if (cover && filesToEncode.length === 0) {
        mediaSlides.push({
          url: cover.mediaUrl,
          mediaKind: cover.mediaKind,
          sortOrder: 0,
        });
      }
    } catch (err) {
      return abortShell(
        400,
        "file_too_large",
        err instanceof Error ? err.message : "Could not store cover media.",
      );
    }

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
        return abortShell(
          400,
          "file_too_large",
          err instanceof Error ? err.message : "Could not store media.",
        );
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
      try {
        const stepMedia = await readMomentMediaInput({
          form,
          fileKey: `process_file_${i}`,
          refKey: `process_file_ref_${i}`,
          kindKey: `process_file_kind_${i}`,
          userId: user.id,
          momentId: momentShell.id,
        });
        if (stepMedia) {
          row.faceMediaUrl = stepMedia.mediaUrl;
          row.faceMediaKind = stepMedia.mediaKind;
        }
      } catch (err) {
        return abortShell(
          400,
          "file_too_large",
          err instanceof Error ? err.message : "Could not store media.",
        );
      }

      const cellOptions: Array<{
        label: string;
        mediaUrl: string;
        mediaKind?: string;
        sortOrder: number;
        focal?: string;
      }> = [];
      for (let t = 0; t < II1_PROCESS_MAX_TYPES; t++) {
        try {
          const cellMedia = await readMomentMediaInput({
            form,
            fileKey: `process_cell_${i}_${t}`,
            refKey: `process_cell_ref_${i}_${t}`,
            kindKey: `process_cell_kind_${i}_${t}`,
            userId: user.id,
            momentId: momentShell.id,
          });
          if (!cellMedia) continue;
          cellOptions.push({
            label: `T${t + 1}`,
            mediaUrl: cellMedia.mediaUrl,
            mediaKind: cellMedia.mediaKind,
            sortOrder: t,
            focal: String(form.get(`process_cell_focal_${i}_${t}`) ?? "").trim() || undefined,
          });
          if (t === 0 && !row.faceMediaUrl) {
            row.faceMediaUrl = cellMedia.mediaUrl;
            row.faceMediaKind = cellMedia.mediaKind;
          }
        } catch (err) {
          return abortShell(
            400,
            "file_too_large",
            err instanceof Error ? err.message : "Could not store media.",
          );
        }
      }
      if (cellOptions.length > 0) {
        row.options = cellOptions;
      }
      enrichedProcessDrafts.push(row);
    }

    const processDrafts = parseProcessDrafts(enrichedProcessDrafts);

    // Persist a process board when at least one cell has media (1×1 boards scrub on II.I).
    const draftsWithOwnFace = processDrafts.filter(
      (d) => d.faceMediaUrl || d.options.some((o) => o.mediaUrl),
    ).length;
    const optionFaces = processDrafts.reduce((n, d) => n + d.options.filter((o) => o.mediaUrl).length, 0);
    const hasFallbackFace = processDrafts.some((d) => !d.faceMediaUrl && d.options.length === 0) && Boolean(mediaUrl);
    const totalFaces = Math.max(draftsWithOwnFace, optionFaces) + (hasFallbackFace ? 1 : 0);
    const wantBoard = processDrafts.length > 0 && totalFaces >= 1;

    const hasVisual =
      Boolean(mediaUrl) ||
      mediaSlides.some((s) => s.url) ||
      wantBoard;

    if (!hasVisual) {
      return abortShell(400, "media_required", "Add a photo, video, or process face before posting.");
    }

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

    // Project-linked posts inherit vault members as Instagram-style co-authors.
    if (projectId) {
      try {
        const { attachAcceptedProjectCollaboratorsToMoment } = await import(
          "@/lib/ii1/project-post-collab"
        );
        await attachAcceptedProjectCollaboratorsToMoment({
          momentId: moment.id,
          projectId,
          posterUserId: user.id,
        });
      } catch (err) {
        console.error(
          "[moments] project collab attach failed",
          err instanceof Error ? err.message : err,
        );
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
