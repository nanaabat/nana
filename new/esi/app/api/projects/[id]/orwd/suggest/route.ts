import { getCurrentUser } from "@/lib/auth/session";
import { jsonError, jsonOk } from "@/lib/api/http-error";
import { requireOooBetaAccess } from "@/lib/billing/require-ooo-beta-access";
import { listUnifiedChronicleTimeline } from "@/lib/db/ooo-chronicle-bridge";
import { upsertOrwdPatternModel } from "@/lib/db/ooo-orwd-training";
import { trainOrwdVaultPatternModel } from "@/lib/ooo/orwd-pattern-train";
import { buildOrwdSuggestionsFromChronicle } from "@/lib/ooo/orwd-suggest";

export const runtime = "nodejs";

/** ORWD 2E stub — preview-only suggestions grounded in Echo chronicle (record_id evidence). */
export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id: projectId } = await context.params;
    const user = await getCurrentUser();
    const access = await requireOooBetaAccess(request, user?.id ?? null, user?.email);
    if (!access.ok) return access.response;

    const url = new URL(request.url);
    const branch = url.searchParams.get("branch")?.trim() || "main";
    const limit = Math.min(Number(url.searchParams.get("limit") ?? "64"), 128);

    const frames = await listUnifiedChronicleTimeline(projectId, limit, branch === "main" ? null : branch);
    const timeline = branch.toLowerCase().includes("explore") ? "explore" : "main";

    // Best-effort: refresh the ORWD training store so Future models have durable blobs.
    const model = trainOrwdVaultPatternModel(projectId, frames);
    if (model) {
      void upsertOrwdPatternModel({
        projectId,
        model,
        userId: user?.id ?? null,
        sourceHeadRecordId: frames[frames.length - 1]?.stateId ?? null,
        learningLane: "bigram-v0",
      }).catch(() => {
        /* training store must not break suggest */
      });
    }

    return jsonOk(
      request,
      buildOrwdSuggestionsFromChronicle(projectId, frames, { timeline, max: 5 }),
    );
  } catch (err) {
    console.error("[projects/orwd/suggest]", err);
    return jsonError(request, 500, {
      code: "orwd_suggest_failed",
      message: "Could not build ORWD suggestions. Ensure Echo history exists on this vault.",
    });
  }
}
