import { getCurrentUser } from "@/lib/auth/session";
import { jsonError, jsonOk } from "@/lib/api/http-error";
import { requireOooBetaAccess } from "@/lib/billing/require-ooo-beta-access";
import { insertOrwdTrainingExample } from "@/lib/db/ooo-orwd-training";
import { requireHostCapability } from "@/lib/ooo/require-host-capability";

export const runtime = "nodejs";

type RouteContext = { params: Promise<{ id: string }> };

/**
 * ORWD suggest outcome feedback for training.
 * Accept = right direction; reject = wrong direction.
 * Persists to ooo_orwd_training_examples (outcome-v3 lane).
 */
export async function POST(request: Request, context: RouteContext) {
  try {
    const { id: projectId } = await context.params;
    const user = await getCurrentUser();
    if (!user) {
      return jsonError(request, 401, { code: "unauthorized", message: "Sign in required." });
    }

    const access = await requireOooBetaAccess(request, user.id);
    if (!access.ok) return access.response;

    const hostGate = await requireHostCapability(request, user.id, "orwd_suggest");
    if (!hostGate.ok) return hostGate.response;

    let body: {
      candidate_id?: string;
      outcome?: "accept" | "reject" | "ignore" | "land";
      evidence_record_ids?: string[];
      prev_record_id?: string | null;
      tool?: string | null;
      apply_as?: string | null;
      label?: string | null;
    };
    try {
      body = await request.json();
    } catch {
      return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON body." });
    }

    const outcome = body.outcome;
    if (outcome !== "accept" && outcome !== "reject" && outcome !== "ignore" && outcome !== "land") {
      return jsonError(request, 400, {
        code: "invalid_outcome",
        message: "outcome must be accept | reject | ignore | land.",
      });
    }

    const candidateId = (body.candidate_id ?? "").trim();
    if (!candidateId) {
      return jsonError(request, 400, {
        code: "missing_candidate",
        message: "candidate_id is required.",
      });
    }

    const evidenceIds = Array.isArray(body.evidence_record_ids)
      ? body.evidence_record_ids.filter((x): x is string => typeof x === "string" && x.length > 0)
      : [];

    const exampleId = await insertOrwdTrainingExample({
      projectId,
      exampleKind: "suggest_outcome",
      outcome,
      prevRecordId: body.prev_record_id ?? null,
      nextRecordId: evidenceIds[0] ?? null,
      prevToken: null,
      nextToken: candidateId,
      actorUserId: user.id,
      evidence: {
        candidate_id: candidateId,
        label: body.label ?? null,
        apply_as: body.apply_as ?? null,
        tool: body.tool ?? null,
        evidence_record_ids: evidenceIds,
        signal: outcome === "accept" ? "right_direction" : outcome === "reject" ? "wrong_direction" : outcome,
      },
    });

    return jsonOk(request, {
      ok: true,
      id: exampleId,
      persisted: exampleId != null,
      outcome,
      signal: outcome === "accept" ? "right_direction" : outcome === "reject" ? "wrong_direction" : outcome,
    });
  } catch (err) {
    console.error("[projects/orwd/feedback POST]", err);
    return jsonError(request, 500, {
      code: "orwd_feedback_failed",
      message: "Could not record ORWD feedback.",
    });
  }
}
