const KIND_MAP: Record<string, string> = {
  "3dm": "Rhino",
  ai: "Illustrator",
  psd: "Photoshop",
  indd: "InDesign",
  dwg: "AutoCAD",
  dxf: "DXF",
  pdf: "PDF",
  png: "Image",
  jpg: "Image",
  jpeg: "Image",
  svg: "Vector",
  skp: "SketchUp",
  blend: "Blender",
  fbx: "FBX",
  obj: "OBJ",
};

export function fileExtension(filename?: string | null): string {
  if (!filename) return "";
  const parts = filename.split(".");
  if (parts.length < 2) return "";
  return (parts.pop() ?? "").toLowerCase();
}

export function designFileKind(filename?: string | null): { ext: string; label: string } {
  const ext = fileExtension(filename);
  const label = KIND_MAP[ext] ?? (ext ? ext.toUpperCase() : "Design file");
  return { ext: ext || "file", label };
}
