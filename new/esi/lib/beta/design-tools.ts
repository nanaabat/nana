/** CAD and design tools applicants can multi-select on /beta. */
export const BETA_CAD_SOFTWARES = [
  { id: "rhino", label: "Rhino" },
  { id: "grasshopper", label: "Grasshopper" },
  { id: "autocad", label: "AutoCAD" },
  { id: "civil3d", label: "Civil 3D" },
  { id: "revit", label: "Revit" },
  { id: "archicad", label: "Archicad" },
  { id: "vectorworks", label: "Vectorworks" },
  { id: "sketchup", label: "SketchUp" },
  { id: "solidworks", label: "SolidWorks" },
  { id: "fusion360", label: "Fusion 360" },
  { id: "inventor", label: "Inventor" },
  { id: "catia", label: "CATIA" },
  { id: "creo", label: "Creo" },
  { id: "nx", label: "NX" },
  { id: "onshape", label: "Onshape" },
  { id: "freecad", label: "FreeCAD" },
  { id: "microstation", label: "MicroStation" },
  { id: "blender", label: "Blender" },
  { id: "maya", label: "Maya" },
  { id: "3dsmax", label: "3ds Max" },
  { id: "cinema4d", label: "Cinema 4D" },
  { id: "illustrator", label: "Illustrator" },
  { id: "photoshop", label: "Photoshop" },
  { id: "indesign", label: "InDesign" },
  { id: "affinity", label: "Affinity Designer" },
  { id: "figma", label: "Figma" },
  { id: "sketch", label: "Sketch" },
  { id: "other", label: "Other" },
] as const;

/** Versioning, PDM, and file sync tools. */
export const BETA_VERSIONING_TOOLS = [
  { id: "none", label: "None / local folders only" },
  { id: "git", label: "Git (GitHub, GitLab, Bitbucket)" },
  { id: "dropbox", label: "Dropbox" },
  { id: "google_drive", label: "Google Drive" },
  { id: "onedrive", label: "OneDrive / SharePoint" },
  { id: "box", label: "Box" },
  { id: "autodesk_docs", label: "Autodesk Docs / ACC / BIM 360" },
  { id: "bluebeam", label: "Bluebeam Studio" },
  { id: "solidworks_pdm", label: "SolidWorks PDM" },
  { id: "autodesk_vault", label: "Autodesk Vault" },
  { id: "perforce", label: "Perforce" },
  { id: "plastic", label: "Plastic SCM / Unity Version Control" },
  { id: "other", label: "Other" },
] as const;

export type BetaCadSoftwareId = (typeof BETA_CAD_SOFTWARES)[number]["id"];
export type BetaVersioningToolId = (typeof BETA_VERSIONING_TOOLS)[number]["id"];

const CAD_IDS = new Set(BETA_CAD_SOFTWARES.map((t) => t.id));
const VERSIONING_IDS = new Set(BETA_VERSIONING_TOOLS.map((t) => t.id));

export function sanitizeCadSoftwares(raw: unknown): BetaCadSoftwareId[] {
  if (!Array.isArray(raw)) return [];
  const out: BetaCadSoftwareId[] = [];
  for (const item of raw) {
    const id = String(item ?? "").trim() as BetaCadSoftwareId;
    if (CAD_IDS.has(id) && !out.includes(id)) out.push(id);
  }
  return out;
}

export function sanitizeVersioningTools(raw: unknown): BetaVersioningToolId[] {
  if (!Array.isArray(raw)) return [];
  const out: BetaVersioningToolId[] = [];
  for (const item of raw) {
    const id = String(item ?? "").trim() as BetaVersioningToolId;
    if (VERSIONING_IDS.has(id) && !out.includes(id)) out.push(id);
  }
  return out;
}

export function labelForCadId(id: string): string {
  return BETA_CAD_SOFTWARES.find((t) => t.id === id)?.label ?? id;
}

export function labelForVersioningId(id: string): string {
  return BETA_VERSIONING_TOOLS.find((t) => t.id === id)?.label ?? id;
}

export function formatToolLabels(
  ids: string[],
  labelFn: (id: string) => string,
): string {
  if (!ids.length) return "(none)";
  return ids.map(labelFn).join(", ");
}
