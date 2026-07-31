import { jsonError, jsonOk } from "@/lib/api/http-error";
import { getCurrentUser } from "@/lib/auth/session";
import { fileToDataUrl } from "@/lib/media/form-file-data-url";
import { appendMomentProcessStamps, parseProcessDrafts } from "@/lib/db/process-stamps";

type RouteContext = { params: Promise<{ id: string }> };

/**
 * Continue/Start process on an owned post: append one or more stamps via a
 * file picker. Seeds a `START` stamp from the moment's cover when it has
 * never had a process chain, then appends the new step(s) after it.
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
    });

    return jsonOk(request, { processStamps }, { status: 201 });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Could not append process";
    const status = message === "Forbidden" ? 403 : 503;
    return jsonError(request, status, { code: "moment_process_append_failed", message });
  }
}
