import { getCurrentUser } from "@/lib/auth/session";
import { jsonError, jsonOk } from "@/lib/api/http-error";
import { MNEMS_PER_SUGGEST } from "@/lib/billing/mnem-allowance";
import { requireOooBetaAccess } from "@/lib/billing/require-ooo-beta-access";
import { recordMnemBurn } from "@/lib/db/mnem-burns";
import { decideOnDemandBurn } from "@/lib/db/on-demand-limits";
import { listUnifiedChronicleTimeline } from "@/lib/db/ooo-chronicle-bridge";
import { upsertOrwdPatternModel } from "@/lib/db/ooo-orwd-training";
import {
  buildOrwdDesignBrief,
  loadStoredOrwdBriefIntent,
} from "@/lib/ooo/orwd-brief";
import type { OrwdHelpMode } from "@/lib/ooo/orwd-help-mode";
import { buildOrwdSuggestionsFromChronicle } from "@/lib/ooo/orwd-suggest";
import { normalizeCadHostTool } from "@/lib/ooo/cad-host";
import { normalizeScopeTag } from "@/lib/ooo/scope-payload";
import { trainOrwdVaultPatternModel } from "@/lib/ooo/orwd-pattern-train";
import { requireHostCapability } from "@/lib/ooo/require-host-capability";

export const runtime = "nodejs";

/** ORWD 2E - preview-only suggestions grounded in Echo chronicle (record_id evidence). */
export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id: projectId } = await context.params;
    const user = await getCurrentUser();
    const access = await requireOooBetaAccess(request, user?.id ?? null, user?.email);
    if (!access.ok) return access.response;

    const hostGate = await requireHostCapability(request, user?.id ?? null, "orwd_suggest");
    if (!hostGate.ok) return hostGate.response;

    if (user?.id) {
      const gate = await decideOnDemandBurn({
        userId: user.id,
        email: user.email,
        channel: "orwd",
        mnems: MNEMS_PER_SUGGEST,
      });
      if (!gate.allowed) {
        return jsonError(request, 402, {
          code: "on_demand_limit",
          message: "On-demand limit reached. Raise it on Spending.",
        });
      }
    }

    const url = new URL(request.url);
    const branch = url.searchParams.get("branch")?.trim() || "main";
    const limit = Math.min(Number(url.searchParams.get("limit") ?? "64"), 128);
    const scope = normalizeScopeTag(url.searchParams.get("scope"));
    const hostTool = normalizeCadHostTool(url.searchParams.get("tool"));
    const helpModeParam = url.searchParams.get("help_mode")?.trim() as OrwdHelpMode | undefined;
    const helpMode =
      helpModeParam === "3d" ||
      helpModeParam === "2d" ||
      helpModeParam === "mixed" ||
      helpModeParam === "unknown"
        ? helpModeParam
        : null;

    const [frames, storedBrief] = await Promise.all([
      listUnifiedChronicleTimeline(projectId, limit, branch === "main" ? null : branch),
      loadStoredOrwdBriefIntent(projectId),
    ]);
    const timeline = branch.toLowerCase().includes("explore") ? "explore" : "main";

    const brief = buildOrwdDesignBrief(projectId, frames, {
      hostTool: hostTool !== "unknown" ? hostTool : null,
      activeScope: scope,
      storedIntent: storedBrief.intent,
      helpMode: helpMode ?? storedBrief.helpMode,
    });

    const model = trainOrwdVaultPatternModel(projectId, frames);
    if (model) {
      void upsertOrwdPatternModel({
        projectId,
        model,
        userId: user?.id ?? null,
        sourceHeadRecordId: frames[frames.length - 1]?.stateId ?? null,
        learningLane: "bigram-v0",
      }).catch(() => {});
    }

    const payload = buildOrwdSuggestionsFromChronicle(projectId, frames, {
      timeline,
      max: 5,
      hostTool: hostTool !== "unknown" ? hostTool : null,
      scope,
      brief,
      storedIntent: storedBrief.intent,
    });

    if (user?.id) {
      await recordMnemBurn({
        userId: user.id,
        projectId,
        channel: "orwd",
        kind: "suggest",
        mnems: MNEMS_PER_SUGGEST,
        sourceEvent: "orwd.suggest",
        props: { host_tool: hostTool, timeline },
      }).catch((err) => {
        console.error("[projects/orwd/suggest] mnem burn", err);
      });
    }

    return jsonOk(request, payload);
  } catch (err) {
    console.error("[projects/orwd/suggest]", err);
    return jsonError(request, 500, {
      code: "orwd_suggest_failed",
      message: "Could not build ORWD suggestions. Ensure Echo history exists on this vault.",
    });
  }
}
