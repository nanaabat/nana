import { jsonError, jsonOk } from "@/lib/api/http-error";
import { getCurrentUser } from "@/lib/auth/session";
import { fileToDataUrl } from "@/lib/media/form-file-data-url";
import {
  appendMomentProcessStamps,
  appendMomentProcessType,
  parseProcessDrafts,
} from "@/lib/db/process-stamps";
import { II1_PROCESS_MAX_TYPES } from "@/lib/morpho/post-formats";

type RouteContext = { params: Promise<{ id: string }> };

/**
 * Continue/Start process on an owned (or collab) post.
 *
 * FormData:
 * - `axis`: `x` (default) append a step, or `y` append a type track
 * - `typeIndex`: Y track to fill when axis=x (default 0)
 * - `typeLabel`: label when axis=y
 * - `process`: JSON drafts (labels); required for axis=x
 * - `process_file_N`: media files for drafts / the new type
 */
export async function POST(request: Request, context: RouteContext) {
  const user = await getCurrentUser();
  if (!user) {
    return jsonError(request, 401, { code: "unauthorized", message: "Unauthorized" });
  }

  const { id } = await context.params;
  if (!id?.trim()) {
    return jsonError(request, 400, { code: "id_required", message: "Moment id required" });
  }

  try {
    const form = await request.formData();
    const axisRaw = String(form.get("axis") ?? "x").trim().toLowerCase();
    const axis = axisRaw === "y" ? "y" : "x";

    const typeIndexRaw = form.get("typeIndex");
    const typeIndex =
      typeof typeIndexRaw === "string" && typeIndexRaw.trim() !== ""
        ? Math.max(0, Math.min(II1_PROCESS_MAX_TYPES - 1, Number.parseInt(typeIndexRaw, 10) || 0))
        : 0;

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

      const stepFile = form.get("process_file_0");
      if (!(stepFile instanceof File) || stepFile.size <= 0) {
        return jsonError(request, 400, {
          code: "file_required",
          message: "Media is required to add a type",
        });
      }

      let mediaUrl: string;
      let mediaKind: "photo" | "video";
      try {
        const parsed = await fileToDataUrl(stepFile);
        mediaUrl = parsed.dataUrl;
        mediaKind = parsed.mediaKind;
      } catch (err) {
        return jsonError(request, 400, {
          code: "file_too_large",
          message: err instanceof Error ? err.message : "Media must be under 3 MB.",
        });
      }

      const stampIdRaw = form.get("stampId");
      const stampId =
        typeof stampIdRaw === "string" && stampIdRaw.trim() ? stampIdRaw.trim() : undefined;

      const processStamps = await appendMomentProcessType({
        momentId: id,
        ownerUserId: user.id,
        typeLabel,
        mediaUrl,
        mediaKind,
        stampId,
      });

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
          const { dataUrl, mediaKind } = await fileToDataUrl(stepFile);
          row.faceMediaUrl = dataUrl;
          row.faceMediaKind = mediaKind;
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
    });

    return jsonOk(request, { processStamps, axis: "x", typeIndex }, { status: 201 });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Could not append process";
    const status =
      message === "Forbidden"
        ? 403
        : /full|already has|does not exist|required/i.test(message)
          ? 400
          : 503;
    return jsonError(request, status, { code: "moment_process_append_failed", message });
  }
}
