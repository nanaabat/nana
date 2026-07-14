import { getCurrentUser } from "@/lib/auth/session";
import { jsonError, jsonOk } from "@/lib/api/http-error";
import { requireOooBetaAccess } from "@/lib/billing/require-ooo-beta-access";
import { listUnifiedChronicleTimeline } from "@/lib/db/ooo-chronicle-bridge";
import {
  loadOrwdPatternModel,
  upsertOrwdPatternModel,
} from "@/lib/db/ooo-orwd-training";
import {
  ORWD_PATTERN_MODEL_VERSION,
  summarizeOrwdPatternModel,
  trainOrwdVaultPatternModel,
} from "@/lib/ooo/orwd-pattern-train";

export const runtime = "nodejs";

/** Inspect or refresh the per-vault ORWD pattern model (v0 bigram — trained from Echo chronicle). */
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
    const limit = Math.min(Number(url.searchParams.get("limit") ?? "128"), 256);
    const persist = url.searchParams.get("persist") !== "0";
    const frames = await listUnifiedChronicleTimeline(projectId, limit, null);
    const model = trainOrwdVaultPatternModel(projectId, frames);

    let persisted = false;
    let storeId: string | null = null;
    if (model && persist) {
      const head = frames[frames.length - 1]?.stateId ?? null;
      const saved = await upsertOrwdPatternModel({
        projectId,
        model,
        userId: user?.id ?? null,
        sourceHeadRecordId: head,
        learningLane: "bigram-v0",
      });
      persisted = saved.persisted;
      storeId = saved.id;
    }

    const stored = !model
      ? await loadOrwdPatternModel(projectId, ORWD_PATTERN_MODEL_VERSION)
      : null;
    const effective = model ?? stored;

    return jsonOk(request, {
      learning_lane: "bigram-v0",
      pattern_model_version: ORWD_PATTERN_MODEL_VERSION,
      trained: effective !== null,
      persisted,
      store_id: storeId,
      summary: effective ? summarizeOrwdPatternModel(effective) : null,
      message: effective
        ? persisted
          ? "Per-vault bigram trained and saved to ORWD training store."
          : "Per-vault bigram available (train on request; store migration may be pending)."
        : "Need ≥3 chronicle moments with recognizable action labels to train v0.",
    });
  } catch (err) {
    console.error("[projects/orwd/pattern-model]", err);
    return jsonError(request, 500, {
      code: "orwd_pattern_model_failed",
      message: "Could not train pattern model from Echo chronicle.",
    });
  }
}
