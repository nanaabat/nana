import type { BetaCadSoftwareId } from "@/lib/beta/design-tools";

/** Priority CAD lanes we are actively testing in beta. */
export const PRIORITY_CAD_LANES = ["rhino", "illustrator", "revit"] as const;
export type PriorityCadLane = (typeof PRIORITY_CAD_LANES)[number];
export type CadApplicationLane = PriorityCadLane | "other";

/** Prefer Rhino > Illustrator > Revit when multiple priority tools are selected. */
export function resolveCadApplicationLane(
  cadSoftwares: readonly string[] | null | undefined,
): CadApplicationLane {
  const set = new Set((cadSoftwares ?? []).map((id) => id.toLowerCase()));
  for (const lane of PRIORITY_CAD_LANES) {
    if (set.has(lane)) return lane;
  }
  return "other";
}

export function cadLaneLabel(lane: CadApplicationLane): string {
  switch (lane) {
    case "rhino":
      return "Rhino";
    case "illustrator":
      return "Illustrator";
    case "revit":
      return "Revit";
    default:
      return "Other tools";
  }
}

export function cadLaneSubjectPrefix(lane: CadApplicationLane): string {
  return `[${cadLaneLabel(lane)}]`;
}

export function isPriorityCadId(id: string): id is PriorityCadLane {
  return (PRIORITY_CAD_LANES as readonly string[]).includes(id);
}

export function filterCadIdsByLane(
  cadSoftwares: readonly BetaCadSoftwareId[] | string[],
  lane: CadApplicationLane,
): string[] {
  if (lane === "other") {
    return cadSoftwares.filter((id) => !isPriorityCadId(id));
  }
  return cadSoftwares.filter((id) => id === lane);
}
