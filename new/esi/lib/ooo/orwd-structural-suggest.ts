/**
 * ORWD structural suggestions — safe fallbacks when habits are unknown (cold start).
 */

import type { PublicChronicleFrame } from "@/lib/db/public-chronicle";
import type { OrwdDesignBrief } from "@/lib/ooo/orwd-brief";
import type { OrwdMaturity } from "@/lib/ooo/orwd-maturity";
import { helpModeLabel } from "@/lib/ooo/orwd-help-mode";
import type { OrwdSuggestCandidate } from "@/lib/ooo/orwd-suggest";
import { normalizeCadHostTool } from "@/lib/ooo/cad-host";

/** Non-ML candidates for blank / warming / early observing vaults. */
export function buildStructuralOrwdCandidates(
  frames: PublicChronicleFrame[],
  brief: OrwdDesignBrief,
  maturity: OrwdMaturity,
  max: number,
): OrwdSuggestCandidate[] {
  if (maturity.learning_phase === "learning" || maturity.learning_phase === "personal") {
    return [];
  }

  const out: OrwdSuggestCandidate[] = [];
  const latest = frames[frames.length - 1];
  const tool = normalizeCadHostTool(latest?.tool ?? brief.primary_tool);

  if (latest?.stateId && maturity.learning_phase !== "blank") {
    out.push({
      id: "structural-continue-latest",
      label: `Continue from "${latest.label}"`,
      rationale: brief.onboarding_hint,
      evidence_record_ids: [latest.stateId],
      source: "present",
      preview_only: true,
      tool: tool !== "unknown" ? tool : undefined,
      preview_url: latest.previewUrl ?? undefined,
      preview_hint: `Stay on the current head — ${helpModeLabel(brief.help_mode)} work.`,
    });
  }

  if (out.length < max) {
    out.push({
      id: "structural-new-explore",
      label: "New explore from Now",
      rationale:
        "Try a design direction without changing main — ORWD explore branch (safe sandbox).",
      evidence_record_ids: latest?.stateId ? [latest.stateId] : [],
      source: "structural",
      preview_only: true,
      tool: tool !== "unknown" ? tool : undefined,
      preview_hint: "Run New explore — edits stay on tl_explore_* until you return to main.",
    });
  }

  if (!brief.intent_text && out.length < max) {
    out.push({
      id: "structural-set-brief",
      label: "Set design brief (what are you building?)",
      rationale:
        "Tell ORWD your intent — e.g. coupe door, elevation study — so suggestions match your goal.",
      evidence_record_ids: latest?.stateId ? [latest.stateId] : [],
      source: "structural",
      preview_only: true,
      preview_hint: "Add intent text or a reference image (Picture / explore upload).",
    });
  }

  if (brief.reference_record_ids.length > 0 && out.length < max) {
    const refId = brief.reference_record_ids[brief.reference_record_ids.length - 1]!;
    const refFrame = frames.find((f) => f.stateId === refId);
    out.push({
      id: "structural-preview-reference",
      label: "Preview reference intent",
      rationale: "Land preview at your attached reference — compare against current model.",
      evidence_record_ids: [refId],
      source: "structural",
      preview_only: true,
      tool: tool !== "unknown" ? tool : undefined,
      preview_url: refFrame?.previewUrl ?? undefined,
      preview_hint: "Preview only — reference guides ORWD ranking, not auto-apply.",
    });
  }

  if (frames.length >= 3 && out.length < max) {
    const mid = frames[Math.floor(frames.length / 2)];
    if (mid?.stateId) {
      out.push({
        id: "structural-revisit-mid",
        label: `Revisit "${mid.label}" as a fork point`,
        rationale: "Branch explore from an earlier Echo moment on this vault.",
        evidence_record_ids: [mid.stateId],
        source: "past",
        preview_only: true,
        tool: normalizeCadHostTool(mid.tool ?? tool),
        preview_url: mid.previewUrl ?? undefined,
        preview_hint: "Open explore from this past state.",
      });
    }
  }

  return out.slice(0, max);
}
