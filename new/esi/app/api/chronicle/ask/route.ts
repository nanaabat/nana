import { jsonError } from "@/lib/api/http-error";
import { getCurrentUser } from "@/lib/auth/session";
import {
  assertChronicleAiEnabled,
  assertTrainingIngestAllowed,
  sanitizeUserPromptText,
} from "@/lib/security/chronicle-ai-guardrails";

/**
 * Chronicle AI Ask endpoint — fail closed until ESI_CHRONICLE_AI_ENABLED=1.
 * No OpenAI/Anthropic SDK, no tools, no RAG retrieval in this handler.
 */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return jsonError(request, 401, { code: "unauthorized", message: "Unauthorized" });
  }

  const enabled = assertChronicleAiEnabled();
  if (!enabled.ok) {
    return jsonError(request, 501, {
      code: enabled.code,
      message: enabled.message,
    });
  }

  let body: { message?: string } = {};
  try {
    body = (await request.json()) as { message?: string };
  } catch {
    return jsonError(request, 400, { code: "bad_request", message: "Invalid JSON body" });
  }

  const sanitized = sanitizeUserPromptText(String(body?.message ?? ""));
  if (!sanitized.text) {
    return jsonError(request, 400, { code: "bad_request", message: "Message is required" });
  }

  // Even with the flag on, refuse until a reviewed model path exists.
  return jsonError(request, 501, {
    code: "ai_not_implemented",
    message:
      "Chronicle AI is flagged on but no model path is shipped yet. Desktop Ask remains keyword help.",
  });
}

/** Training ingest stays off unless both flags are set — still unimplemented. */
export async function PUT(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return jsonError(request, 401, { code: "unauthorized", message: "Unauthorized" });
  }
  const allowed = assertTrainingIngestAllowed();
  if (!allowed.ok) {
    return jsonError(request, 403, {
      code: allowed.code,
      message: allowed.message,
    });
  }
  return jsonError(request, 501, {
    code: "training_not_implemented",
    message: "Training ingest is not implemented.",
  });
}
