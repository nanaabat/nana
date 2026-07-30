import { getCurrentUser } from "@/lib/auth/session";
import { jsonError, jsonOk } from "@/lib/api/http-error";
import { requireOooBetaAccess } from "@/lib/billing/require-ooo-beta-access";
import { listUnifiedChronicleTimeline } from "@/lib/db/ooo-chronicle-bridge";
import {
  buildOrwdDesignBrief,
  loadStoredOrwdBriefIntent,
  orwdBriefToIngestRow,
  upsertOrwdDesignBrief,
} from "@/lib/ooo/orwd-brief";
import type { OrwdHelpMode } from "@/lib/ooo/orwd-help-mode";
import { normalizeScopeTag } from "@/lib/ooo/scope-payload";
import { requireHostCapability } from "@/lib/ooo/require-host-capability";

export const runtime = "nodejs";

type RouteContext = { params: Promise<{ id: string }> };

/** ORWD design brief — explicit intent + help mode for cold/warm start. */
export async function GET(request: Request, context: RouteContext) {
  try {
    const { id: projectId } = await context.params;
    const user = await getCurrentUser();
    const access = await requireOooBetaAccess(request, user?.id ?? null);
    if (!access.ok) return access.response;

    const hostGate = await requireHostCapability(request, user?.id ?? null, "orwd_brief");
    if (!hostGate.ok) return hostGate.response;

    const url = new URL(request.url);
    const scope = normalizeScopeTag(url.searchParams.get("scope"));
    const hostTool = url.searchParams.get("tool")?.trim() || null;

    const [frames, stored] = await Promise.all([
      listUnifiedChronicleTimeline(projectId, 64, null),
      loadStoredOrwdBriefIntent(projectId),
    ]);

    const brief = buildOrwdDesignBrief(projectId, frames, {
      hostTool,
      activeScope: scope,
      storedIntent: stored.intent,
      helpMode: stored.helpMode,
    });

    return jsonOk(request, { brief });
  } catch (err) {
    console.error("[projects/orwd/brief GET]", err);
    return jsonError(request, 500, {
      code: "orwd_brief_failed",
      message: "Could not load ORWD design brief.",
    });
  }
}

export async function PUT(request: Request, context: RouteContext) {
  try {
    const { id: projectId } = await context.params;
    const user = await getCurrentUser();
    if (!user) return jsonError(request, 401, { code: "unauthorized", message: "Sign in required." });

    const access = await requireOooBetaAccess(request, user.id);
    if (!access.ok) return access.response;

    const hostGate = await requireHostCapability(request, user.id, "orwd_brief");
    if (!hostGate.ok) return hostGate.response;

    let body: {
      intent_text?: string;
      host_tool?: string;
      lane_key?: string;
      scope_tags?: string[];
      help_mode?: OrwdHelpMode;
    };
    try {
      body = await request.json();
    } catch {
      return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON body." });
    }

    const intentText = (body.intent_text ?? "").trim();
    if (!intentText) {
      return jsonError(request, 400, {
        code: "intent_required",
        message: "intent_text is required.",
      });
    }

    const row = orwdBriefToIngestRow({
      projectId,
      intentText,
      hostTool: body.host_tool,
      laneKey:
        body.lane_key === "drawings" ||
        body.lane_key === "presentation" ||
        body.lane_key === "other" ||
        body.lane_key === "model"
          ? body.lane_key
          : "model",
      scopeTags: body.scope_tags,
      helpMode: body.help_mode,
    });

    await upsertOrwdDesignBrief({ projectId, userId: user.id, row });

    const frames = await listUnifiedChronicleTimeline(projectId, 64, null);
    const brief = buildOrwdDesignBrief(projectId, frames, {
      hostTool: body.host_tool,
      storedIntent: intentText,
      helpMode: body.help_mode ?? null,
    });

    return jsonOk(request, { ok: true, brief });
  } catch (err) {
    console.error("[projects/orwd/brief PUT]", err);
    return jsonError(request, 500, {
      code: "orwd_brief_save_failed",
      message: "Could not save ORWD design brief.",
    });
  }
}
