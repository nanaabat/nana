/**
 * ORWD 2E — CAD next-move suggestions from Echo chronicle.
 * v0 label bigrams + v1 change-summary CAD tokens + structural cold-start fallbacks.
 *
 * @see docs/ooo-orwd-pattern-learning.md
 * @see ../../ooo/docs/orwd-cad-suggestions.md
 */

import type { PublicChronicleFrame } from "@/lib/db/public-chronicle";
import {
  buildOrwdDesignBrief,
  type OrwdDesignBrief,
} from "@/lib/ooo/orwd-brief";
import {
  detectOrwdMaturity,
  shouldShowPatternProbability,
  type OrwdMaturity,
} from "@/lib/ooo/orwd-maturity";
import { frameMatchesScope, normalizeScopeTag } from "@/lib/ooo/scope-payload";
import { buildStructuralOrwdCandidates } from "@/lib/ooo/orwd-structural-suggest";
import {
  actionTokenFromLabel,
  cadTokenFromFrame,
  humanizeCadToken,
  normalizeHostTool,
} from "@/lib/ooo/orwd-pattern-tokens";
import {
  ORWD_CAD_PATTERN_MODEL_VERSION,
  ORWD_PATTERN_MODEL_VERSION,
  coalescePatternModel,
  predictOrwdCadNextActions,
  predictOrwdNextActions,
  summarizeOrwdPatternModel,
  trainOrwdCadPatternModel,
  trainOrwdVaultPatternModel,
  type OrwdCadVaultPatternModel,
  type OrwdVaultPatternModel,
} from "@/lib/ooo/orwd-pattern-train";

export type OrwdSuggestCandidate = {
  id: string;
  label: string;
  rationale: string;
  /** Echo history evidence — required for ORWD suggest when landable. */
  evidence_record_ids: string[];
  /** present | past | pattern | learned | structural */
  source: "present" | "past" | "pattern" | "learned" | "structural";
  preview_only: true;
  /** Set when source=learned — bigram probability from vault model */
  pattern_probability?: number;
  /** Host CAD tool (rhino | illustrator | …) */
  tool?: string;
  /** Proposed ChangeClass for CAD next move */
  proposed_change_class?: string;
  /** Channels for the proposed move */
  channels?: string[];
  /** Short CAD-oriented hint for host UI */
  preview_hint?: string;
  /** Chronicle viewport / artifact thumb when available */
  preview_url?: string | null;
};

export type OrwdSuggestResponse = {
  project_id: string;
  timeline: "main" | "explore";
  candidates: OrwdSuggestCandidate[];
  history_count: number;
  pattern_model: ReturnType<typeof summarizeOrwdPatternModel> | null;
  pattern_model_version: string | null;
  /** Primary learning lane used for CAD candidates */
  learning_lane: "bigram-v0" | "change-summary-v1" | "structural";
  /** Host filter applied (if any) */
  host_tool?: string | null;
  learning_phase: OrwdMaturity["learning_phase"];
  confidence: OrwdMaturity["confidence"];
  help_mode: OrwdDesignBrief["help_mode"];
  active_scope: string | null;
  onboarding_hint: string;
  design_brief: Pick<
    OrwdDesignBrief,
    "intent_text" | "reference_record_ids" | "scope_tags" | "lane_key" | "primary_tool"
  >;
};

export type BuildOrwdSuggestOpts = {
  timeline?: "main" | "explore";
  max?: number;
  /** Prefer candidates for this host (rhino | illustrator). */
  hostTool?: string | null;
  /** Filter to frames touching this scope tag (layer/part). */
  scope?: string | null;
  /** Optional stored models when chronicle is thin. */
  storedLabelModel?: OrwdVaultPatternModel | null;
  storedCadModel?: OrwdCadVaultPatternModel | null;
  /** Merged design brief (from orwd-brief.ts). */
  brief?: OrwdDesignBrief | null;
  storedIntent?: string | null;
};

function attachPreviewUrl(
  candidate: OrwdSuggestCandidate,
  frames: PublicChronicleFrame[],
): OrwdSuggestCandidate {
  if (candidate.preview_url) return candidate;
  const evidenceId = candidate.evidence_record_ids[0];
  if (!evidenceId) return candidate;
  const frame = frames.find((f) => f.stateId === evidenceId);
  if (!frame?.previewUrl) return candidate;
  return { ...candidate, preview_url: frame.previewUrl };
}

function filterFramesForSuggest(
  frames: PublicChronicleFrame[],
  opts?: BuildOrwdSuggestOpts,
): PublicChronicleFrame[] {
  const hostTool = opts?.hostTool ? normalizeHostTool(opts.hostTool) : null;
  const scope = normalizeScopeTag(opts?.scope ?? opts?.brief?.active_scope);

  return frames.filter((frame) => {
    if (hostTool && frame.tool && normalizeHostTool(frame.tool) !== hostTool) return false;
    if (scope && !frameMatchesScope(frame, scope)) return false;
    return true;
  });
}

/** Build preview-only CAD suggestions from Echo chronicle frames (no auto-apply). */
export function buildOrwdSuggestionsFromChronicle(
  projectId: string,
  frames: PublicChronicleFrame[],
  opts?: BuildOrwdSuggestOpts,
): OrwdSuggestResponse {
  const max = opts?.max ?? 5;
  const timeline = opts?.timeline ?? "main";
  const hostTool = opts?.hostTool ? normalizeHostTool(opts.hostTool) : null;
  const maturity = detectOrwdMaturity(frames.length);
  const brief =
    opts?.brief ??
    buildOrwdDesignBrief(projectId, frames, {
      hostTool,
      activeScope: opts?.scope,
      storedIntent: opts?.storedIntent,
    });

  const scopedFrames = filterFramesForSuggest(frames, opts);
  const trainFrames = scopedFrames.length >= 3 ? scopedFrames : frames;
  const candidates: OrwdSuggestCandidate[] = [];

  const trainedLabel = trainOrwdVaultPatternModel(projectId, trainFrames);
  const trainedCad = trainOrwdCadPatternModel(projectId, trainFrames);
  const labelModel = coalescePatternModel(trainedLabel, opts?.storedLabelModel ?? null);
  const cadModel = coalescePatternModel(trainedCad, opts?.storedCadModel ?? null);

  const structural = buildStructuralOrwdCandidates(scopedFrames, brief, maturity, max);
  for (const row of structural) {
    candidates.push(attachPreviewUrl(row, frames));
  }

  if (frames.length === 0) {
    return finalizeResponse(
      projectId,
      timeline,
      hostTool,
      candidates,
      frames,
      brief,
      maturity,
      null,
      null,
      "structural",
    );
  }

  const latest = scopedFrames[scopedFrames.length - 1] ?? frames[frames.length - 1];
  const latestTool = normalizeHostTool(latest?.tool ?? hostTool ?? brief.primary_tool ?? "unknown");

  if (
    latest?.stateId &&
    !candidates.some((c) => c.id === "continue-latest" || c.id === "structural-continue-latest")
  ) {
    candidates.push(
      attachPreviewUrl(
        {
          id: "continue-latest",
          label: `Continue from "${latest.label}"`,
          rationale: "Present head — extend the last committed design move on this vault.",
          evidence_record_ids: [latest.stateId],
          source: "present",
          preview_only: true,
          tool: latestTool !== "unknown" ? latestTool : undefined,
          proposed_change_class: latest.changeClasses?.[0],
          channels: latest.channels,
          preview_hint: "Stay on the current CAD head and make the next edit.",
        },
        frames,
      ),
    );
  }

  let usedLane: OrwdSuggestResponse["learning_lane"] =
    structural.length > 0 && maturity.learning_phase !== "learning" && maturity.learning_phase !== "personal"
      ? "structural"
      : "bigram-v0";

  if (cadModel && latest && maturity.pattern_ready) {
    const lastCad = cadTokenFromFrame(latest);
    if (lastCad) {
      for (const pred of predictOrwdCadNextActions(cadModel, lastCad, 3, hostTool)) {
        if (candidates.length >= max) break;
        if (pred.evidence_record_ids.length === 0) continue;
        usedLane = "change-summary-v1";
        const showProb = shouldShowPatternProbability(maturity);
        candidates.push(
          attachPreviewUrl(
            {
              id: `cad-${pred.prev_token}-${pred.next_token}`,
              label: showProb
                ? `Often next: ${humanizeCadToken(pred.next_token)} (${Math.round(pred.probability * 100)}% on this vault)`
                : `Often next: ${humanizeCadToken(pred.next_token)} (early signal)`,
              rationale: `Learned CAD process from Echo — transition seen ${pred.count}×. Example: "${pred.next_label}".`,
              evidence_record_ids: pred.evidence_record_ids,
              source: "learned",
              preview_only: true,
              pattern_probability: showProb ? pred.probability : undefined,
              tool: pred.tool,
              proposed_change_class: pred.proposed_change_class,
              channels: pred.channels,
              preview_hint: pred.preview_hint,
            },
            frames,
          ),
        );
      }
    }
  }

  if (labelModel && latest && maturity.pattern_ready && candidates.filter((c) => c.source === "learned").length < 2) {
    const lastToken = actionTokenFromLabel(latest.label);
    if (lastToken) {
      for (const pred of predictOrwdNextActions(labelModel, lastToken, 3)) {
        if (candidates.length >= max) break;
        if (pred.evidence_record_ids.length === 0) continue;
        if (candidates.some((c) => c.id === `learned-${lastToken}-${pred.next_token}`)) continue;
        const showProb = shouldShowPatternProbability(maturity);
        candidates.push(
          attachPreviewUrl(
            {
              id: `learned-${lastToken}-${pred.next_token}`,
              label: showProb
                ? `Often next after ${lastToken}: ${pred.next_token} (${Math.round(pred.probability * 100)}% on this vault)`
                : `Often next after ${lastToken}: ${pred.next_token} (early signal)`,
              rationale: `Learned from your Echo chronicle — transition seen ${pred.count}×. Example: "${pred.next_label}".`,
              evidence_record_ids: pred.evidence_record_ids,
              source: "learned",
              preview_only: true,
              pattern_probability: showProb ? pred.probability : undefined,
              tool: latestTool !== "unknown" ? latestTool : undefined,
              preview_hint: `Try another ${pred.next_token} based on vault habits.`,
            },
            frames,
          ),
        );
      }
    }
  }

  const verbCounts = new Map<string, { count: number; recordIds: string[] }>();
  for (const frame of trainFrames) {
    const verb = actionTokenFromLabel(frame.label);
    if (!verb || !frame.stateId) continue;
    if (hostTool && frame.tool && normalizeHostTool(frame.tool) !== hostTool) continue;
    const row = verbCounts.get(verb) ?? { count: 0, recordIds: [] };
    row.count += 1;
    if (row.recordIds.length < 3) row.recordIds.push(frame.stateId);
    verbCounts.set(verb, row);
  }

  if (maturity.pattern_ready) {
    for (const [verb, meta] of [...verbCounts.entries()]
      .sort((a, b) => b[1].count - a[1].count)
      .slice(0, 3)) {
      if (candidates.length >= max) break;
      if (candidates.some((c) => c.id === `pattern-${verb}`)) continue;
      candidates.push(
        attachPreviewUrl(
          {
            id: `pattern-${verb}`,
            label: `Try another ${verb} (seen ${meta.count}× in history)`,
            rationale: "Frequency pattern from Echo chronicle — grounded in labels you recorded.",
            evidence_record_ids: meta.recordIds,
            source: "pattern",
            preview_only: true,
            tool: hostTool ?? (latestTool !== "unknown" ? latestTool : undefined),
            preview_hint: `Repeat a common ${verb} move on this vault.`,
          },
          frames,
        ),
      );
    }
  }

  const primaryModel = usedLane === "change-summary-v1" ? cadModel : labelModel;

  return finalizeResponse(
    projectId,
    timeline,
    hostTool,
    candidates.slice(0, max),
    frames,
    brief,
    maturity,
    primaryModel,
    cadModel,
    usedLane,
  );
}

function finalizeResponse(
  projectId: string,
  timeline: "main" | "explore",
  hostTool: string | null,
  candidates: OrwdSuggestCandidate[],
  frames: PublicChronicleFrame[],
  brief: OrwdDesignBrief,
  maturity: OrwdMaturity,
  primaryModel: OrwdVaultPatternModel | OrwdCadVaultPatternModel | null,
  cadModel: OrwdCadVaultPatternModel | null,
  usedLane: OrwdSuggestResponse["learning_lane"],
): OrwdSuggestResponse {
  return {
    project_id: projectId,
    timeline,
    candidates,
    history_count: frames.length,
    pattern_model: primaryModel ? summarizeOrwdPatternModel(primaryModel) : null,
    pattern_model_version: primaryModel
      ? primaryModel.version
      : cadModel
        ? ORWD_CAD_PATTERN_MODEL_VERSION
        : primaryModel === null && frames.length >= 3
          ? ORWD_PATTERN_MODEL_VERSION
          : null,
    learning_lane: usedLane,
    host_tool: hostTool,
    learning_phase: maturity.learning_phase,
    confidence: maturity.confidence,
    help_mode: brief.help_mode,
    active_scope: brief.active_scope,
    onboarding_hint: brief.onboarding_hint,
    design_brief: {
      intent_text: brief.intent_text,
      reference_record_ids: brief.reference_record_ids,
      scope_tags: brief.scope_tags,
      lane_key: brief.lane_key,
      primary_tool: brief.primary_tool,
    },
  };
}

function emptyResponse(
  projectId: string,
  timeline: "main" | "explore",
  hostTool: string | null,
): OrwdSuggestResponse {
  const brief = buildOrwdDesignBrief(projectId, [], { hostTool });
  const maturity = detectOrwdMaturity(0);
  const structural = buildStructuralOrwdCandidates([], brief, maturity, 5);
  return {
    project_id: projectId,
    timeline,
    candidates: structural,
    history_count: 0,
    pattern_model: null,
    pattern_model_version: null,
    learning_lane: "structural",
    host_tool: hostTool,
    learning_phase: maturity.learning_phase,
    confidence: maturity.confidence,
    help_mode: brief.help_mode,
    active_scope: null,
    onboarding_hint: brief.onboarding_hint,
    design_brief: {
      intent_text: null,
      reference_record_ids: [],
      scope_tags: [],
      lane_key: null,
      primary_tool: brief.primary_tool,
    },
  };
}

export { emptyResponse };
