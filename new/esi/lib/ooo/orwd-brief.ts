/**
 * ORWD design brief — explicit intent + references merged with Echo chronicle.
 */

import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import type { PublicChronicleFrame } from "@/lib/db/public-chronicle";
import type { OooHistoryIngestRow } from "@/lib/ooo/chronicle-identity";
import {
  detectOrwdMaturity,
  onboardingHintForMaturity,
  type OrwdLearningPhase,
} from "@/lib/ooo/orwd-maturity";
import {
  helpModeLabel,
  normalizeOrwdLaneKey,
  primaryToolFromFrames,
  resolveOrwdHelpMode,
  type OrwdHelpMode,
  type OrwdLaneKey,
} from "@/lib/ooo/orwd-help-mode";
import { normalizeScopeTag, scopeTagsFromPayload } from "@/lib/ooo/scope-payload";

export const ORWD_BRIEF_CLIENT_EVENT_ID = "orwd_design_brief_current" as const;

export type OrwdDesignBrief = {
  project_id: string;
  intent_text: string | null;
  reference_record_ids: string[];
  help_mode: OrwdHelpMode;
  scope_tags: string[];
  active_scope: string | null;
  learning_phase: OrwdLearningPhase;
  primary_tool: string;
  lane_key: OrwdLaneKey | null;
  onboarding_hint: string;
};

export type BuildOrwdBriefOpts = {
  hostTool?: string | null;
  activeScope?: string | null;
  explicitIntent?: string | null;
  helpMode?: OrwdHelpMode | null;
};

function artifactRecordIds(frames: PublicChronicleFrame[]): string[] {
  return frames
    .filter((f) => f.eventKind === "artifact" || f.eventKind === "intent")
    .map((f) => f.stateId)
    .filter(Boolean);
}

function scopeTagsFromFrames(frames: PublicChronicleFrame[]): string[] {
  const tags = new Set<string>();
  for (const frame of frames) {
    for (const t of frame.scopeTags ?? []) {
      const n = normalizeScopeTag(t);
      if (n) tags.add(n);
    }
  }
  return [...tags];
}

function laneFromFrames(frames: PublicChronicleFrame[]): OrwdLaneKey | null {
  for (let i = frames.length - 1; i >= 0; i--) {
    const lane = normalizeOrwdLaneKey(frames[i]?.laneKey);
    if (lane) return lane;
  }
  return null;
}

/** Build merged design brief from chronicle + optional stored intent row. */
export function buildOrwdDesignBrief(
  projectId: string,
  frames: PublicChronicleFrame[],
  opts?: BuildOrwdBriefOpts & { storedIntent?: string | null },
): OrwdDesignBrief {
  const maturity = detectOrwdMaturity(frames.length);
  const referenceIds = artifactRecordIds(frames);
  const scopeTags = scopeTagsFromFrames(frames);
  const activeScope = normalizeScopeTag(opts?.activeScope) ?? scopeTags[0] ?? null;
  const laneKey = laneFromFrames(frames);
  const primaryTool = primaryToolFromFrames(frames, opts?.hostTool);
  const intentText = opts?.storedIntent?.trim() || opts?.explicitIntent?.trim() || null;

  const helpMode = resolveOrwdHelpMode({
    hostTool: primaryTool,
    laneKey,
    hasReferenceArtifacts: referenceIds.length > 0,
    explicit: opts?.helpMode ?? null,
  });

  return {
    project_id: projectId,
    intent_text: intentText,
    reference_record_ids: referenceIds,
    help_mode: helpMode,
    scope_tags: scopeTags,
    active_scope: activeScope,
    learning_phase: maturity.learning_phase,
    primary_tool: primaryTool,
    lane_key: laneKey,
    onboarding_hint: onboardingHintForMaturity(maturity),
  };
}

export function orwdBriefToIngestRow(input: {
  projectId: string;
  intentText: string;
  hostTool?: string | null;
  laneKey?: OrwdLaneKey | null;
  scopeTags?: string[];
  helpMode?: OrwdHelpMode | null;
}): OooHistoryIngestRow {
  const intent = input.intentText.trim().slice(0, 500);
  return {
    client_event_id: ORWD_BRIEF_CLIENT_EVENT_ID,
    event_kind: "intent",
    event_name: "orwd_design_brief",
    change_unit_label: intent || "Design brief",
    intent,
    lane_key: input.laneKey ?? "model",
    source_tool: input.hostTool ?? "esi",
    actor_type: "human",
    payload: {
      orwd_brief: true,
      scope_tags: input.scopeTags ?? [],
      help_mode: input.helpMode ?? "unknown",
    },
  };
}

/** Load persisted brief intent from ooo_events (best-effort). */
export async function loadStoredOrwdBriefIntent(projectId: string): Promise<{
  intent: string | null;
  scopeTags: string[];
  helpMode: OrwdHelpMode | null;
  laneKey: OrwdLaneKey | null;
}> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) {
    return { intent: null, scopeTags: [], helpMode: null, laneKey: null };
  }

  const { data, error } = await admin
    .from("ooo_events")
    .select("intent, lane_key, payload")
    .eq("project_id", projectId)
    .eq("client_event_id", ORWD_BRIEF_CLIENT_EVENT_ID)
    .maybeSingle();

  if (error || !data) {
    return { intent: null, scopeTags: [], helpMode: null, laneKey: null };
  }

  const payload =
    data.payload && typeof data.payload === "object"
      ? (data.payload as Record<string, unknown>)
      : {};

  const helpRaw = typeof payload.help_mode === "string" ? payload.help_mode : null;
  const helpMode =
    helpRaw === "3d" || helpRaw === "2d" || helpRaw === "mixed" || helpRaw === "unknown"
      ? helpRaw
      : null;

  return {
    intent: data.intent != null ? String(data.intent).trim() || null : null,
    scopeTags: scopeTagsFromPayload(payload),
    helpMode,
    laneKey: normalizeOrwdLaneKey(data.lane_key != null ? String(data.lane_key) : null),
  };
}

export async function upsertOrwdDesignBrief(input: {
  projectId: string;
  userId: string;
  row: OooHistoryIngestRow;
}): Promise<{ ok: boolean }> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");

  const { data: existing } = await admin
    .from("ooo_events")
    .select("id")
    .eq("project_id", input.projectId)
    .eq("client_event_id", ORWD_BRIEF_CLIENT_EVENT_ID)
    .maybeSingle();

  const body = {
    event_kind: input.row.event_kind ?? "intent",
    event_name: input.row.event_name,
    change_unit_label: input.row.change_unit_label?.trim().slice(0, 500) ?? null,
    lane_key: input.row.lane_key ?? null,
    source_tool: input.row.source_tool ?? "esi",
    intent: input.row.intent?.trim().slice(0, 500) ?? null,
    payload: input.row.payload ?? {},
    happened_at: input.row.happened_at ?? new Date().toISOString(),
    actor_user_id: input.userId,
    actor_type: input.row.actor_type ?? "human",
  };

  if (existing?.id) {
    const { error } = await admin.from("ooo_events").update(body).eq("id", existing.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  }

  const { error } = await admin.from("ooo_events").insert({
    id: crypto.randomUUID(),
    project_id: input.projectId,
    client_event_id: ORWD_BRIEF_CLIENT_EVENT_ID,
    ...body,
  });
  if (error) throw new Error(error.message);
  return { ok: true };
}

export function briefSummaryLine(brief: OrwdDesignBrief): string {
  const parts: string[] = [helpModeLabel(brief.help_mode)];
  if (brief.intent_text) parts.push(`“${brief.intent_text.slice(0, 60)}”`);
  if (brief.active_scope) parts.push(`scope: ${brief.active_scope}`);
  return parts.join(" · ");
}
