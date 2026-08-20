import { after } from "next/server";
import { jsonError, jsonOk } from "@/lib/api/http-error";
import { getCurrentUser } from "@/lib/auth/session";
import { ingestMomentMediaFile } from "@/lib/media/moment-media-ingest";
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

    async function readProcessFile0(): Promise<{ mediaUrl: string; mediaKind: "photo" | "video" }> {
      const stepFile = form.get("process_file_0");
      if (!(stepFile instanceof File) || stepFile.size <= 0) {
        throw Object.assign(new Error("Media is required"), { code: "file_required" as const });
      }
      try {
        const parsed = await ingestMomentMediaFile(stepFile, userId, id);
        return { mediaUrl: parsed.mediaUrl, mediaKind: parsed.mediaKind };
      } catch (err) {
        throw Object.assign(
          new Error(err instanceof Error ? err.message : "Media must be under 3 MB."),
          { code: "file_too_large" as const },
        );
      }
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
        media = await readProcessFile0();
      } catch (err) {
        const code =
          (err as { code?: string }).code === "file_too_large" ? "file_too_large" : "file_required";
        return jsonError(request, 400, {
          code,
          message: err instanceof Error ? err.message : "Media is required",
        });
      }
      const processStamps = await fillMomentProcessCell({
        momentId: id,
        ownerUserId: user.id,
        stepIndex,
        typeIndex,
        mediaUrl: media.mediaUrl,
        mediaKind: media.mediaKind,
        label: "STEP",
      });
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
        media = await readProcessFile0();
      } catch (err) {
        const code =
          (err as { code?: string }).code === "file_too_large" ? "file_too_large" : "file_required";
        return jsonError(request, 400, {
          code,
          message: err instanceof Error ? err.message : "Media is required to add a type",
        });
      }

      const stampIdRaw = form.get("stampId");
      const stampId =
        typeof stampIdRaw === "string" && stampIdRaw.trim() ? stampIdRaw.trim() : undefined;

      const processStamps = await appendMomentProcessType({
        momentId: id,
        ownerUserId: user.id,
        typeLabel,
        mediaUrl: media.mediaUrl,
        mediaKind: media.mediaKind,
        stampId,
        stepIndex,
      });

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
      return jsonError(request, 400, {
        code: "step_required",
        message: "At least one step with a label is required",
      });
    }

    const enrichedDrafts: unknown[] = [];
    for (let i = 0; i < rawDrafts.length; i++) {
      const item = rawDrafts[i];
      const row: Record<string, unknown> =
        item && typeof item === "object" ? { ...(item as Record<string, unknown>) } : {};
      const stepFile = form.get(`process_file_${i}`);
      if (stepFile instanceof File && stepFile.size > 0) {
        try {
          const parsed = await ingestMomentMediaFile(stepFile, userId, id);
          row.faceMediaUrl = parsed.mediaUrl;
          row.faceMediaKind = parsed.mediaKind;
        } catch (err) {
          return jsonError(request, 400, {
            code: "file_too_large",
            message: err instanceof Error ? err.message : "Media must be under 3 MB.",
          });
        }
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
