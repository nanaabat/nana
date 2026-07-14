/**
 * ORWD help routing — 2D vs 3D from host ToolRef + lane + references.
 */

import { cadHostKind, normalizeCadHostTool } from "@/lib/ooo/cad-host";

export type OrwdHelpMode = "3d" | "2d" | "mixed" | "unknown";
export type OrwdLaneKey = "model" | "drawings" | "presentation" | "other";

export function normalizeOrwdLaneKey(raw: string | null | undefined): OrwdLaneKey | null {
  const v = (raw ?? "").trim().toLowerCase();
  if (v === "model" || v === "drawings" || v === "presentation" || v === "other") return v;
  return null;
}

/** Resolve how ORWD should help given host, lane, and optional reference artifacts. */
export function resolveOrwdHelpMode(input: {
  hostTool?: string | null;
  laneKey?: string | null;
  hasReferenceArtifacts?: boolean;
  explicit?: OrwdHelpMode | null;
}): OrwdHelpMode {
  if (input.explicit && input.explicit !== "unknown") return input.explicit;

  const hostKind = cadHostKind(input.hostTool);
  const lane = normalizeOrwdLaneKey(input.laneKey);

  if (hostKind === "2d" || lane === "drawings") return "2d";
  if (hostKind === "3d" || lane === "model") {
    return input.hasReferenceArtifacts ? "mixed" : "3d";
  }
  if (lane === "presentation") return "2d";
  if (input.hasReferenceArtifacts && hostKind === "unknown") return "mixed";
  if (hostKind === "unknown") return "unknown";
  if (hostKind === "platform") return input.hasReferenceArtifacts ? "mixed" : "unknown";
  return "3d";
}

export function helpModeLabel(mode: OrwdHelpMode): string {
  switch (mode) {
    case "3d":
      return "3D spatial";
    case "2d":
      return "2D graphic";
    case "mixed":
      return "3D with 2D reference";
    default:
      return "CAD";
  }
}

export function primaryToolFromFrames(
  frames: { tool?: string }[],
  fallback?: string | null,
): string {
  for (let i = frames.length - 1; i >= 0; i--) {
    const t = normalizeCadHostTool(frames[i]?.tool);
    if (t !== "unknown") return t;
  }
  const fb = normalizeCadHostTool(fallback);
  return fb !== "unknown" ? fb : "unknown";
}
