import { jsonError, jsonOk } from "@/lib/api/http-error";
import { getCurrentUser } from "@/lib/auth/session";
import { buildDesktopHelpReply } from "@/lib/composer/esi-local-ask";
import { getProjectById } from "@/lib/db/projects";
import { sanitizeUserPromptText } from "@/lib/security/chronicle-ai-guardrails";
import {
  isProjectMemorySchemaRelatedError,
  projectMemorySchemaErrorUserMessage,
} from "@/lib/utils/db-setup";

type AskBody = {
  message?: string | null;
  ooo_version?: string | null;
  context?: {
    commit_count?: number | null;
    latest?: { message?: string | null; time?: string | null } | null;
  } | null;
};

/**
 * Desktop "Ask" static help for using the Esi desktop app (where to click).
 * No AI, no Chronicle queries; auth + project check only.
 */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) {
    return jsonError(request, 401, { code: "unauthorized", message: "Unauthorized" });
  }

  const { id: projectId } = await params;
  if (!projectId) {
    return jsonError(request, 400, { code: "bad_request", message: "Project ID required" });
  }

  let body: AskBody;
  try {
    body = (await request.json()) as AskBody;
  } catch {
    return jsonError(request, 400, { code: "bad_request", message: "Invalid JSON body" });
  }

  const sanitized = sanitizeUserPromptText(String(body?.message ?? ""));
  if (!sanitized.text) {
    return jsonError(request, 400, { code: "bad_request", message: "Message is required" });
  }

  try {
    const project = await getProjectById(projectId, user.id);
    if (!project) {
      return jsonError(request, 404, { code: "not_found", message: "Project not found" });
    }

    const oooLabel = String(body?.ooo_version ?? "auto").trim() || "auto";
    const safeEcho =
      sanitized.text.length > 280 ? `${sanitized.text.slice(0, 280)}…` : sanitized.text;

    const reply = buildDesktopHelpReply({
      userMessage: safeEcho,
      projectTitle: project.title || projectId,
      projectId,
      oooVersionLabel: oooLabel,
    });

    return jsonOk(request, {
      reply,
      kind: "desktop_help" as const,
      ai_enabled: false,
    });
  } catch (e) {
    const raw = e instanceof Error ? e.message : "Composer ask failed";
    const messageOut = isProjectMemorySchemaRelatedError(raw)
      ? projectMemorySchemaErrorUserMessage("try again")
      : raw;
    return jsonError(request, 500, { code: "server_error", message: messageOut });
  }
}
