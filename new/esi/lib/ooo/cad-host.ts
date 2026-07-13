/**
 * CAD host ToolRefs for Echo + ORWD — host-agnostic by design.
 * Every connector (Rhino, Revit, Illustrator, …) syncs Echo with the same
 * chronicle shape and trains ORWD on the same ooo_orwd_* store.
 *
 * @see ../../ooo/docs/orwd-cad-suggestions.md
 * @see ../../ooo/schemas/common.json#/$defs/ToolRef
 */

/** Canonical ToolRef ids used in provenance.tool / ooo_events.source_tool / ORWD tokens. */
export const CAD_HOST_TOOLS = [
  "rhino",
  "revit",
  "grasshopper",
  "illustrator",
  "indesign",
  "autocad",
  "solidworks",
  "blender",
  "sketchup",
  "archicad",
  "vectorworks",
  "esi",
] as const;

export type CadHostTool = (typeof CAD_HOST_TOOLS)[number] | (string & {});

const ALIASES: Record<string, string> = {
  rhino3d: "rhino",
  "rhino-3d": "rhino",
  ai: "illustrator",
  adobeillustrator: "illustrator",
  "adobe-illustrator": "illustrator",
  id: "indesign",
  adobeindesign: "indesign",
  "adobe-indesign": "indesign",
  gh: "grasshopper",
  aca: "autocad",
  "auto-cad": "autocad",
  sw: "solidworks",
};

export type CadHostKind = "3d" | "2d" | "platform" | "unknown";

const HOST_KIND: Record<string, CadHostKind> = {
  rhino: "3d",
  revit: "3d",
  grasshopper: "3d",
  autocad: "3d",
  solidworks: "3d",
  blender: "3d",
  sketchup: "3d",
  archicad: "3d",
  vectorworks: "3d",
  illustrator: "2d",
  indesign: "2d",
  esi: "platform",
};

/** Normalize any connector-reported tool string to a stable ToolRef. */
export function normalizeCadHostTool(tool: string | null | undefined): string {
  const raw = (tool ?? "").trim().toLowerCase();
  if (!raw) return "unknown";
  const aliased = ALIASES[raw] ?? raw;
  const cleaned = aliased.replace(/[^a-z0-9_-]/g, "").slice(0, 32);
  return cleaned || "unknown";
}

export function cadHostKind(tool: string | null | undefined): CadHostKind {
  const t = normalizeCadHostTool(tool);
  return HOST_KIND[t] ?? (t === "unknown" ? "unknown" : "3d");
}

export function isKnownCadHostTool(tool: string | null | undefined): boolean {
  const t = normalizeCadHostTool(tool);
  return (CAD_HOST_TOOLS as readonly string[]).includes(t);
}

/**
 * Resolve source_tool for Echo ingest — prefer explicit row, then payload, never invent a CAD host.
 * Platform-only rows may use `esi`.
 */
export function resolveEchoSourceTool(input: {
  sourceTool?: string | null;
  payload?: Record<string, unknown> | null;
  fallback?: string | null;
}): string {
  const fromRow = normalizeCadHostTool(input.sourceTool);
  if (fromRow !== "unknown") return fromRow;

  const payload = input.payload ?? {};
  const fromPayload = normalizeCadHostTool(
    (typeof payload.host_tool === "string" && payload.host_tool) ||
      (typeof payload.source_tool === "string" && payload.source_tool) ||
      (typeof payload.tool === "string" && payload.tool) ||
      null,
  );
  if (fromPayload !== "unknown") return fromPayload;

  const fallback = normalizeCadHostTool(input.fallback);
  return fallback !== "unknown" ? fallback : "unknown";
}
