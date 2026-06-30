import type { ProfileMoment } from "@/types/profile";

export const CHRONICLE_PHASES = ["SKETCH", "BUILD", "REFINE", "LAUNCH", "SHARE"] as const;

export type ChroniclePhase = (typeof CHRONICLE_PHASES)[number];

export function chroniclePhaseForMoment(moment: ProfileMoment): ChroniclePhase {
  switch (moment.kind) {
    case "behind":
      return "SKETCH";
    case "live":
      return "LAUNCH";
    case "media":
      return "SHARE";
    case "project": {
      const n = moment.stateCount ?? 0;
      if (n <= 3) return "BUILD";
      if (n <= 12) return "REFINE";
      return "LAUNCH";
    }
    default:
      return "SHARE";
  }
}

export function filterMomentsByPhase(
  moments: ProfileMoment[],
  phase: ChroniclePhase | "ALL",
): ProfileMoment[] {
  if (phase === "ALL") return moments;
  return moments.filter((m) => chroniclePhaseForMoment(m) === phase);
}

export function chroniclePhaseCaption(phase: ChroniclePhase): string {
  switch (phase) {
    case "SKETCH":
      return "Early ideas and behind-the-scenes";
    case "BUILD":
      return "Vaults taking shape on the timeline";
    case "REFINE":
      return "Iteration and craft in motion";
    case "LAUNCH":
      return "Live moments and shipped work";
    case "SHARE":
      return "Photos, clips, and public updates";
    default:
      return "";
  }
}
