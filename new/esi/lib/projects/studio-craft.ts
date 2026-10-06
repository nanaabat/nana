/**
 * Craft chips for Crit Trace and Pinup wall (designer + engineer studio feel).
 */

export type StudioCraft =
  | "architect"
  | "fashion"
  | "engineer_cad"
  | "engineer_docs"
  | "industrial"
  | "mixed";

export function craftFromSheetKey(sheetKey: string | null | undefined): StudioCraft {
  const k = String(sheetKey || "").toLowerCase();
  if (
    k.includes("station") ||
    k.includes("layout") ||
    k.includes("process") ||
    k.includes("cell") ||
    k.endsWith(".dxf")
  ) {
    return "industrial";
  }
  if (k.includes("massing") || (k.endsWith(".3dm") && k.includes("china"))) return "architect";
  if (k.endsWith(".3dm") && (k.includes("struct") || k.includes("steel"))) return "engineer_cad";
  if (k.endsWith(".ai") || k.includes("runway") || k.includes("look")) return "fashion";
  if (k.endsWith(".indd") || k.includes("lookbook")) return "fashion";
  if (k.endsWith(".pdf") || k.includes("spec")) return "engineer_docs";
  if (k.endsWith(".3dm")) return "architect";
  return "mixed";
}

export function craftLabel(craft: StudioCraft): string {
  switch (craft) {
    case "architect":
      return "Architect";
    case "fashion":
      return "Fashion";
    case "engineer_cad":
      return "Engineer CAD";
    case "engineer_docs":
      return "Engineer docs";
    case "industrial":
      return "Industrial";
    default:
      return "Studio";
  }
}

export function craftTraceHint(craft: StudioCraft): string {
  switch (craft) {
    case "architect":
      return "Trace massing Seals. Mark edges, heights, street wall. Use Looking Diff before Fold.";
    case "fashion":
      return "Trace look sheets. Mark silhouette, fabric, sequence. Look pack Check before Fold.";
    case "engineer_cad":
      return "Trace structure Seals. Mark load paths. Clash Check red blocks Fold.";
    case "engineer_docs":
      return "Trace specs. Mark page notes that must land with Fold. Pull first after Fold.";
    case "industrial":
      return "Trace the cell. Mark station, cycle, flow. Time stays on the wall.";
    default:
      return "Trace on Chronicle or open Office Hours. Marks stay off geometry.";
  }
}

export const CRIT_CRAFT_WALL = [
  { craft: "architect" as const, title: "Massing desk", sheet: "chinatown-massing.3dm" },
  { craft: "fashion" as const, title: "Runway desk", sheet: "runway-look.ai" },
  { craft: "engineer_cad" as const, title: "Structure desk", sheet: "structure.3dm" },
  { craft: "engineer_docs" as const, title: "Specs desk", sheet: "specs.pdf" },
];
