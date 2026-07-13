/**
 * ORWD 2E — CAD next-move suggestions from Echo chronicle.
 * v0 label bigrams + v1 change-summary CAD tokens. Preview only.
 *
 * @see docs/ooo-orwd-pattern-learning.md
 * @see ../../ooo/docs/orwd-cad-suggestions.md
 */

import type { PublicChronicleFrame } from "@/lib/db/public-chronicle";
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
  /** Echo history evidence — required for ORWD suggest. */
  evidence_record_ids: string[];
  /** present | past | pattern | learned */
  source: "present" | "past" | "pattern" | "learned";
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
};

export type OrwdSuggestResponse = {
  project_id: string;
  timeline: "main" | "explore";
  candidates: OrwdSuggestCandidate[];
  history_count: number;
  pattern_model: ReturnType<typeof summarizeOrwdPatternModel> | null;
  pattern_model_version: string | null;
  /** Primary learning lane used for CAD candidates */
  learning_lane: "bigram-v0" | "change-summary-v1";
  /** Host filter applied (if any) */
  host_tool?: string | null;
};

export type BuildOrwdSuggestOpts = {
  timeline?: "main" | "explore";
  max?: number;
  /** Prefer candidates for this host (rhino | illustrator). */
  hostTool?: string | null;
  /** Optional stored models when chronicle is thin. */
  storedLabelModel?: OrwdVaultPatternModel | null;
  storedCadModel?: OrwdCadVaultPatternModel | null;
};

/** Build preview-only CAD suggestions from Echo chronicle frames (no auto-apply). */
export function buildOrwdSuggestionsFromChronicle(
  projectId: string,
  frames: PublicChronicleFrame[],
  opts?: BuildOrwdSuggestOpts,
): OrwdSuggestResponse {
  const max = opts?.max ?? 5;
  const timeline = opts?.timeline ?? "main";
  const hostTool = opts?.hostTool ? normalizeHostTool(opts.hostTool) : null;
  const candidates: OrwdSuggestCandidate[] = [];

  const trainedLabel = trainOrwdVaultPatternModel(projectId, frames);
  const trainedCad = trainOrwdCadPatternModel(projectId, frames);
  const labelModel = coalescePatternModel(trainedLabel, opts?.storedLabelModel ?? null);
  const cadModel = coalescePatternModel(trainedCad, opts?.storedCadModel ?? null);

  if (frames.length === 0) {
    return emptyResponse(projectId, timeline, hostTool);
  }

  const latest = frames[frames.length - 1];
  const latestTool = normalizeHostTool(latest?.tool ?? hostTool ?? "unknown");

  if (latest?.stateId) {
    candidates.push({
      id: "continue-latest",
      label: `Continue from "${latest.label}"`,
      rationale: "Present head — extend the last committed design move on this vault.",
      evidence_record_ids: [latest.stateId],
      source: "present",
      preview_only: true,
      tool: latestTool,
      proposed_change_class: latest.changeClasses?.[0],
      channels: latest.channels,
      preview_hint: "Stay on the current CAD head and make the next edit.",
    });
  }

  // Prefer v1 CAD change-summary predictions when available.
  let usedLane: "bigram-v0" | "change-summary-v1" = "bigram-v0";
  if (cadModel && latest) {
    const lastCad = cadTokenFromFrame(latest);
    if (lastCad) {
      for (const pred of predictOrwdCadNextActions(cadModel, lastCad, 3, hostTool)) {
        if (candidates.length >= max) break;
        if (pred.evidence_record_ids.length === 0) continue;
        usedLane = "change-summary-v1";
        candidates.push({
          id: `cad-${pred.prev_token}-${pred.next_token}`,
          label: `Often next: ${humanizeCadToken(pred.next_token)} (${Math.round(pred.probability * 100)}% on this vault)`,
          rationale: `Learned CAD process from Echo — transition seen ${pred.count}×. Example: "${pred.next_label}".`,
          evidence_record_ids: pred.evidence_record_ids,
          source: "learned",
          preview_only: true,
          pattern_probability: pred.probability,
          tool: pred.tool,
          proposed_change_class: pred.proposed_change_class,
          channels: pred.channels,
          preview_hint: pred.preview_hint,
        });
      }
    }
  }

  if (labelModel && latest && candidates.filter((c) => c.source === "learned").length < 2) {
    const lastToken = actionTokenFromLabel(latest.label);
    if (lastToken) {
      for (const pred of predictOrwdNextActions(labelModel, lastToken, 3)) {
        if (candidates.length >= max) break;
        if (pred.evidence_record_ids.length === 0) continue;
        if (candidates.some((c) => c.id === `learned-${lastToken}-${pred.next_token}`)) continue;
        candidates.push({
          id: `learned-${lastToken}-${pred.next_token}`,
          label: `Often next after ${lastToken}: ${pred.next_token} (${Math.round(pred.probability * 100)}% on this vault)`,
          rationale: `Learned from your Echo chronicle — transition seen ${pred.count}×. Example: "${pred.next_label}".`,
          evidence_record_ids: pred.evidence_record_ids,
          source: "learned",
          preview_only: true,
          pattern_probability: pred.probability,
          tool: latestTool,
          preview_hint: `Try another ${pred.next_token} based on vault habits.`,
        });
      }
    }
  }

  const verbCounts = new Map<string, { count: number; recordIds: string[] }>();
  for (const frame of frames) {
    const verb = actionTokenFromLabel(frame.label);
    if (!verb || !frame.stateId) continue;
    if (hostTool && frame.tool && normalizeHostTool(frame.tool) !== hostTool) continue;
    const row = verbCounts.get(verb) ?? { count: 0, recordIds: [] };
    row.count += 1;
    if (row.recordIds.length < 3) row.recordIds.push(frame.stateId);
    verbCounts.set(verb, row);
  }

  for (const [verb, meta] of [...verbCounts.entries()]
    .sort((a, b) => b[1].count - a[1].count)
    .slice(0, 3)) {
    if (candidates.length >= max) break;
    if (candidates.some((c) => c.id === `pattern-${verb}`)) continue;
    candidates.push({
      id: `pattern-${verb}`,
      label: `Try another ${verb} (seen ${meta.count}× in history)`,
      rationale: "Frequency pattern from Echo chronicle — grounded in labels you recorded.",
      evidence_record_ids: meta.recordIds,
      source: "pattern",
      preview_only: true,
      tool: hostTool ?? latestTool,
      preview_hint: `Repeat a common ${verb} move on this vault.`,
    });
  }

  if (frames.length >= 3) {
    const mid = frames[Math.floor(frames.length / 2)];
    if (mid?.stateId && candidates.length < max) {
      candidates.push({
        id: "revisit-mid",
        label: `Revisit "${mid.label}" as a fork point`,
        rationale: "Past moment — ORWD can branch explore from an earlier Echo save.",
        evidence_record_ids: [mid.stateId],
        source: "past",
        preview_only: true,
        tool: normalizeHostTool(mid.tool ?? hostTool ?? "unknown"),
        preview_hint: "Open an explore branch from this past Echo moment.",
      });
    }
  }

  const primaryModel = usedLane === "change-summary-v1" ? cadModel : labelModel;

  return {
    project_id: projectId,
    timeline,
    candidates: candidates.slice(0, max),
    history_count: frames.length,
    pattern_model: primaryModel ? summarizeOrwdPatternModel(primaryModel) : null,
    pattern_model_version: primaryModel
      ? primaryModel.version
      : cadModel
        ? ORWD_CAD_PATTERN_MODEL_VERSION
        : labelModel
          ? ORWD_PATTERN_MODEL_VERSION
          : null,
    learning_lane: usedLane,
    host_tool: hostTool,
  };
}

function emptyResponse(
  projectId: string,
  timeline: "main" | "explore",
  hostTool: string | null,
): OrwdSuggestResponse {
  return {
    project_id: projectId,
    timeline,
    candidates: [],
    history_count: 0,
    pattern_model: null,
    pattern_model_version: null,
    learning_lane: "change-summary-v1",
    host_tool: hostTool,
  };
}
