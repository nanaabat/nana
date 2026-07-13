/**
 * ORWD pattern learning — per-vault models from Echo chronicle.
 * v0: label action bigrams · v1: CAD change-summary bigrams (tool:ChangeClass:channel).
 *
 * @see docs/ooo-orwd-pattern-learning.md
 */

import type { PublicChronicleFrame } from "@/lib/db/public-chronicle";
import {
  actionTokenFromLabel,
  cadTokenFromFrame,
  humanizeCadToken,
  parseCadToken,
} from "@/lib/ooo/orwd-pattern-tokens";

export const ORWD_PATTERN_MODEL_VERSION = "orwd-pattern-v0-bigram" as const;
export const ORWD_CAD_PATTERN_MODEL_VERSION = "orwd-pattern-v1-change-summary" as const;

export type OrwdBigramCell = {
  count: number;
  /** record_id where this transition occurred */
  evidence_record_ids: string[];
  /** label at the "next" step — for human-readable suggest copy */
  next_label: string;
};

export type OrwdVaultPatternModel = {
  version: typeof ORWD_PATTERN_MODEL_VERSION;
  project_id: string;
  trained_at: string;
  history_count: number;
  transition_count: number;
  /** prev token → next token → stats */
  bigrams: Record<string, Record<string, OrwdBigramCell>>;
  token_freq: Record<string, number>;
};

export type OrwdCadVaultPatternModel = {
  version: typeof ORWD_CAD_PATTERN_MODEL_VERSION;
  project_id: string;
  trained_at: string;
  history_count: number;
  transition_count: number;
  bigrams: Record<string, Record<string, OrwdBigramCell>>;
  token_freq: Record<string, number>;
};

export type OrwdPatternPrediction = {
  prev_token: string;
  next_token: string;
  probability: number;
  count: number;
  evidence_record_ids: string[];
  next_label: string;
};

export type OrwdCadPatternPrediction = OrwdPatternPrediction & {
  tool: string;
  proposed_change_class: string;
  channels: string[];
  preview_hint: string;
};

const MIN_HISTORY = 3;

function recordId(frame: PublicChronicleFrame): string | null {
  const id = frame.stateId?.trim();
  return id || null;
}

function trainBigrams(
  frames: PublicChronicleFrame[],
  tokenize: (frame: PublicChronicleFrame) => string | null,
): {
  bigrams: Record<string, Record<string, OrwdBigramCell>>;
  token_freq: Record<string, number>;
  transition_count: number;
} | null {
  if (frames.length < MIN_HISTORY) return null;

  const bigrams: Record<string, Record<string, OrwdBigramCell>> = {};
  const token_freq: Record<string, number> = {};
  let transition_count = 0;

  for (let i = 0; i < frames.length; i++) {
    const token = tokenize(frames[i]);
    if (!token) continue;
    token_freq[token] = (token_freq[token] ?? 0) + 1;

    if (i === 0) continue;
    const prev = tokenize(frames[i - 1]);
    const nextId = recordId(frames[i]);
    if (!prev || !nextId) continue;

    bigrams[prev] ??= {};
    const cell = bigrams[prev][token] ?? {
      count: 0,
      evidence_record_ids: [],
      next_label: frames[i].label,
    };
    cell.count += 1;
    if (cell.evidence_record_ids.length < 5 && !cell.evidence_record_ids.includes(nextId)) {
      cell.evidence_record_ids.push(nextId);
    }
    bigrams[prev][token] = cell;
    transition_count += 1;
  }

  if (transition_count === 0) return null;
  return { bigrams, token_freq, transition_count };
}

/** Train a tiny per-vault bigram from chronicle order (labels → action tokens). */
export function trainOrwdVaultPatternModel(
  projectId: string,
  frames: PublicChronicleFrame[],
): OrwdVaultPatternModel | null {
  const trained = trainBigrams(frames, (f) => actionTokenFromLabel(f.label));
  if (!trained) return null;

  return {
    version: ORWD_PATTERN_MODEL_VERSION,
    project_id: projectId,
    trained_at: new Date().toISOString(),
    history_count: frames.length,
    transition_count: trained.transition_count,
    bigrams: trained.bigrams,
    token_freq: trained.token_freq,
  };
}

/** Train CAD change-summary bigrams: tool:ChangeClass:channel. */
export function trainOrwdCadPatternModel(
  projectId: string,
  frames: PublicChronicleFrame[],
): OrwdCadVaultPatternModel | null {
  const trained = trainBigrams(frames, cadTokenFromFrame);
  if (!trained) return null;

  return {
    version: ORWD_CAD_PATTERN_MODEL_VERSION,
    project_id: projectId,
    trained_at: new Date().toISOString(),
    history_count: frames.length,
    transition_count: trained.transition_count,
    bigrams: trained.bigrams,
    token_freq: trained.token_freq,
  };
}

function predictFromBigrams(
  bigrams: Record<string, Record<string, OrwdBigramCell>>,
  lastToken: string,
  max: number,
): OrwdPatternPrediction[] {
  const row = bigrams[lastToken];
  if (!row) return [];

  const total = Object.values(row).reduce((s, c) => s + c.count, 0);
  if (total === 0) return [];

  return Object.entries(row)
    .map(([next_token, cell]) => ({
      prev_token: lastToken,
      next_token,
      probability: cell.count / total,
      count: cell.count,
      evidence_record_ids: cell.evidence_record_ids,
      next_label: cell.next_label,
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, max);
}

/** Given the latest action token, predict likely next moves from learned bigrams. */
export function predictOrwdNextActions(
  model: OrwdVaultPatternModel,
  lastToken: string,
  max = 3,
): OrwdPatternPrediction[] {
  return predictFromBigrams(model.bigrams, lastToken, max);
}

/** Predict CAD next moves from v1 change-summary model. */
export function predictOrwdCadNextActions(
  model: OrwdCadVaultPatternModel,
  lastToken: string,
  max = 3,
  preferTool?: string | null,
): OrwdCadPatternPrediction[] {
  let preds = predictFromBigrams(model.bigrams, lastToken, max * 2);
  if (preferTool) {
    const tool = preferTool.trim().toLowerCase();
    const filtered = preds.filter((p) => p.next_token.startsWith(`${tool}:`));
    if (filtered.length > 0) preds = filtered;
  }
  return preds.slice(0, max).map((p) => {
    const parsed = parseCadToken(p.next_token);
    return {
      ...p,
      tool: parsed?.tool ?? "unknown",
      proposed_change_class: parsed?.changeClass ?? "UNKNOWN",
      channels: parsed?.channel ? [parsed.channel] : [],
      preview_hint: `Next CAD move: ${humanizeCadToken(p.next_token)}`,
    };
  });
}

export function summarizeOrwdPatternModel(model: OrwdVaultPatternModel | OrwdCadVaultPatternModel) {
  const topTokens = Object.entries(model.token_freq)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([token, count]) => ({ token, count }));

  return {
    version: model.version,
    project_id: model.project_id,
    trained_at: model.trained_at,
    history_count: model.history_count,
    transition_count: model.transition_count,
    top_tokens: topTokens,
    bigram_keys: Object.keys(model.bigrams).length,
  };
}

/** Prefer freshly trained model; fall back to stored when chronicle is thin. */
export function coalescePatternModel<T extends OrwdVaultPatternModel | OrwdCadVaultPatternModel>(
  trained: T | null,
  stored: T | null,
): T | null {
  return trained ?? stored;
}
