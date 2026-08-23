import { after } from "next/server";
import { jsonError, jsonOk } from "@/lib/api/http-error";
import { getCurrentUser } from "@/lib/auth/session";
import { readMomentMediaInput } from "@/lib/media/moment-media-from-form";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { notifyEngagementRecipient } from "@/lib/social/engagement-notify";
import {
  appendMomentProcessStamps,
  appendMomentProcessType,
  fillMomentProcessCell,
  parseProcessDrafts,
} from "@/lib/db/process-stamps";
import { II1_PROCESS_MAX_STEPS, II1_PROCESS_MAX_TYPES } from "@/lib/morpho/post-formats";

type RouteContext = { params: Promise<{ id: string }> };

/**
 * Append process media only. Frame ratio (aspect), collage, and feedLayout stay locked
 * from create / first publish. Never rewrite those fields here.
 */
function scheduleProcessContinueNotify(momentId: string, actorId: string) {
  after(async () => {
    try {
      const admin = createSupabaseServiceRoleClient();
      if (!admin) return;
      const { data } = await admin
        .from("esi_profile_moments")
        .select("user_id")
        .eq("id", momentId)
        .maybeSingle();
      if (!data?.user_id) return;
      const ownerId = String(data.user_id);
      if (ownerId === actorId) return;
      await notifyEngagementRecipient({
        recipientId: ownerId,
        actorId,
        kind: "process_continue",
        targetId: momentId,
      });
    } catch (err) {
      console.error("[process] notify failed", err instanceof Error ? err.message : err);
    }
  });
}

/**
 * Continue/Start process on an owned (or collab) post.
 *
 * FormData:
 * - `axis`: `x` tip-append step, `y` new lane, or `cell` fill any empty TnSm
 * - `typeIndex`: Y track (default 0)
 * - `stepIndex`: S column when axis=cell (or plant new lane / fill hole)
 * - `typeLabel`: label when axis=y
 * - `process`: JSON drafts (labels); required for axis=x
 * - `process_file_N`: media files
 */
export async function POST(request: Request, context: RouteContext) {
  const user = await getCurrentUser();
  if (!user) {
    return jsonError(request, 401, { code: "unauthorized", message: "Unauthorized" });
  }
  const userId = user.id;

  const { id } = await context.params;
  if (!id?.trim()) {
    return jsonError(request, 400, { code: "id_required", message: "Moment id required" });
  }

  try {
    const form = await request.formData();
    const axisRaw = String(form.get("axis") ?? "x").trim().toLowerCase();
    const axis = axisRaw === "y" ? "y" : axisRaw === "cell" ? "cell" : "x";

    const typeIndexRaw = form.get("typeIndex");
    const typeIndex =
      typeof typeIndexRaw === "string" && typeIndexRaw.trim() !== ""
        ? Math.max(0, Math.min(II1_PROCESS_MAX_TYPES - 1, Number.parseInt(typeIndexRaw, 10) || 0))
        : 0;

    const stepIndexRaw = form.get("stepIndex");
    const stepIndexParsed =
      typeof stepIndexRaw === "string" && stepIndexRaw.trim() !== ""
        ? Number.parseInt(stepIndexRaw, 10)
        : NaN;
    const stepIndex = Number.isFinite(stepIndexParsed)
      ? Math.max(0, Math.min(II1_PROCESS_MAX_STEPS - 1, stepIndexParsed))
      : undefined;

    async function readProcessMedia(index = 0): Promise<{ mediaUrl: string; mediaKind: "photo" | "video" }> {
      try {
        const parsed = await readMomentMediaInput({
          form,
          fileKey: `process_file_${index}`,
          refKey: `process_file_ref_${index}`,
          kindKey: `process_file_kind_${index}`,
          userId,
          momentId: id,
        });
        if (!parsed) {
          throw Object.assign(new Error("Media is required"), { code: "file_required" as const });
        }
        return parsed;
      } catch (err) {
        const code = (err as { code?: string }).code;
        if (code === "file_required" || code === "invalid_media_ref") throw err;
        throw Object.assign(
          new Error(err instanceof Error ? err.message : "Could not store media."),
          { code: "file_too_large" as const },
        );
      }
    }

    function mediaErrorCode(err: unknown): "file_too_large" | "file_required" {
      return (err as { code?: string }).code === "file_too_large" ? "file_too_large" : "file_required";
    }

    if (axis === "cell") {
      if (stepIndex == null) {
        return jsonError(request, 400, {
          code: "step_required",
          message: "stepIndex is required to fill a cell",
        });
      }
      let media: { mediaUrl: string; mediaKind: "photo" | "video" };
      try {
        media = await readProcessMedia(0);
      } catch (err) {
        return jsonError(request, 400, {
          code: mediaErrorCode(err),
          message: err instanceof Error ? err.message : "Media is required",
        });
      }
      const extras: Array<{ mediaUrl: string; mediaKind: "photo" | "video" }> = [];
      try {
        for (let i = 1; i < II1_PROCESS_MAX_STEPS; i++) {
          const extra = await readMomentMediaInput({
            form,
            fileKey: `process_file_${i}`,
            refKey: `process_file_ref_${i}`,
            kindKey: `process_file_kind_${i}`,
            userId,
            momentId: id,
          });
          if (!extra) break;
          extras.push(extra);
        }
      } catch (err) {
        return jsonError(request, 400, {
          code: mediaErrorCode(err),
          message: err instanceof Error ? err.message : "Could not store media.",
        });
      }
      let processStamps = await fillMomentProcessCell({
        momentId: id,
        ownerUserId: user.id,
        stepIndex,
        typeIndex,
        mediaUrl: media.mediaUrl,
        mediaKind: media.mediaKind,
        label: "STEP",
      });
      if (extras.length > 0) {
        processStamps = await appendMomentProcessStamps({
          momentId: id,
          ownerUserId: user.id,
          typeIndex,
          drafts: extras.map((item) => ({
            label: "STEP",
            faceMediaUrl: item.mediaUrl,
            faceMediaKind: item.mediaKind,
            options: [],
          })),
        });
      }
      scheduleProcessContinueNotify(id, user.id);
      return jsonOk(request, { processStamps, axis: "cell", stepIndex, typeIndex }, { status: 201 });
    }

    if (axis === "y") {
      const typeLabel =
        String(form.get("typeLabel") ?? "").trim() ||
        (() => {
          const processRaw = form.get("process");
          if (typeof processRaw === "string" && processRaw.trim()) {
            try {
              const parsed = JSON.parse(processRaw) as unknown;
              const first = Array.isArray(parsed) ? parsed[0] : null;
              if (first && typeof first === "object") {
                const label = String((first as { label?: unknown }).label ?? "").trim();
                if (label) return label;
              }
            } catch {
              /* ignore */
            }
          }
          return "";
        })();

      let media: { mediaUrl: string; mediaKind: "photo" | "video" };
      try {
        media = await readProcessMedia(0);
      } catch (err) {
        return jsonError(request, 400, {
          code: mediaErrorCode(err),
          message: err instanceof Error ? err.message : "Media is required to add a type",
        });
      }

      const extrasY: Array<{ mediaUrl: string; mediaKind: "photo" | "video" }> = [];
      try {
        for (let i = 1; i < II1_PROCESS_MAX_STEPS; i++) {
          const extra = await readMomentMediaInput({
            form,
            fileKey: `process_file_${i}`,
            refKey: `process_file_ref_${i}`,
            kindKey: `process_file_kind_${i}`,
            userId,
            momentId: id,
          });
          if (!extra) break;
          extrasY.push(extra);
        }
      } catch (err) {
        return jsonError(request, 400, {
          code: mediaErrorCode(err),
          message: err instanceof Error ? err.message : "Could not store media.",
        });
      }

      const stampIdRaw = form.get("stampId");
      const stampId =
        typeof stampIdRaw === "string" && stampIdRaw.trim() ? stampIdRaw.trim() : undefined;

      let processStamps = await appendMomentProcessType({
        momentId: id,
        ownerUserId: user.id,
        typeLabel,
        mediaUrl: media.mediaUrl,
        mediaKind: media.mediaKind,
        stampId,
        stepIndex,
      });
      if (extrasY.length > 0) {
        const plantedType = Math.max(
          1,
          processStamps.reduce((max, s) => {
            const hi = s.options.reduce((m, o) => Math.max(m, Number(o.sortOrder) || 0), 0);
            return Math.max(max, hi);
          }, 0),
        );
        processStamps = await appendMomentProcessStamps({
          momentId: id,
          ownerUserId: user.id,
          typeIndex: plantedType,
          drafts: extrasY.map((item) => ({
            label: "STEP",
            faceMediaUrl: item.mediaUrl,
            faceMediaKind: item.mediaKind,
            options: [],
          })),
        });
      }

      scheduleProcessContinueNotify(id, user.id);
      return jsonOk(request, { processStamps, axis: "y" }, { status: 201 });
    }

    const processRaw = form.get("process");

    let rawDrafts: unknown[] = [];
    if (typeof processRaw === "string" && processRaw.trim()) {
      try {
        const parsed = JSON.parse(processRaw);
        rawDrafts = Array.isArray(parsed) ? parsed : [];
      } catch {
        return jsonError(request, 400, {
          code: "invalid_process",
          message: "Process stamps must be valid JSON",
        });
      }
    }

    if (rawDrafts.length === 0) {
      const file0 = form.get("process_file_0");
      const ref0 = form.get("process_file_ref_0");
      const hasFile = file0 instanceof File && file0.size > 0;
      const hasRef = typeof ref0 === "string" && ref0.trim().length > 0;
      if (!hasFile && !hasRef) {
        return jsonError(request, 400, {
          code: "step_required",
          message: "At least one step with a label is required",
        });
      }
      rawDrafts.push({ label: "STEP" });
    }
    while (rawDrafts.length < II1_PROCESS_MAX_STEPS) {
      const i = rawDrafts.length;
      const file = form.get(`process_file_${i}`);
      const ref = form.get(`process_file_ref_${i}`);
      const hasFile = file instanceof File && file.size > 0;
      const hasRef = typeof ref === "string" && ref.trim().length > 0;
      if (!hasFile && !hasRef) break;
      rawDrafts.push({ label: "STEP" });
    }

    const enrichedDrafts: unknown[] = [];
    for (let i = 0; i < rawDrafts.length; i++) {
      const item = rawDrafts[i];
      const row: Record<string, unknown> =
        item && typeof item === "object" ? { ...(item as Record<string, unknown>) } : {};
      try {
        const parsed = await readMomentMediaInput({
          form,
          fileKey: `process_file_${i}`,
          refKey: `process_file_ref_${i}`,
          kindKey: `process_file_kind_${i}`,
          userId,
          momentId: id,
        });
        if (parsed) {
          row.faceMediaUrl = parsed.mediaUrl;
          row.faceMediaKind = parsed.mediaKind;
        }
      } catch (err) {
        return jsonError(request, 400, {
          code: "file_too_large",
          message: err instanceof Error ? err.message : "Could not store media.",
        });
      }
      enrichedDrafts.push(row);
    }

    const drafts = parseProcessDrafts(enrichedDrafts);
    if (drafts.length === 0) {
      return jsonError(request, 400, {
        code: "step_required",
        message: "At least one labeled step is required",
      });
    }

    const processStamps = await appendMomentProcessStamps({
      momentId: id,
      ownerUserId: user.id,
      drafts,
      typeIndex,
      stepIndex,
    });

    scheduleProcessContinueNotify(id, user.id);
    return jsonOk(request, { processStamps, axis: "x", typeIndex, stepIndex }, { status: 201 });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Could not append process";
    const status =
      message === "Forbidden"
        ? 403
        : /full|already has|does not exist|required|already filled|skipping ahead/i.test(message)
          ? 400
          : 503;
    return jsonError(request, status, { code: "moment_process_append_failed", message });
  }
}
