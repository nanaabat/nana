/**
 * Allowed file types and MIME mapping. Single source for upload validation and UI.
 * See docs/esi-code-structure-quick-reference.md.
 */

export const ALLOWED_EXTENSIONS = [
  ".3dm",
  ".ai",
  ".indd",
  ".skp",
  ".dwg",
  ".pdf",
] as const;

export const EXTENSION_MIME: Record<string, string> = {
  ".3dm": "application/octet-stream",
  ".ai": "application/illustrator",
  ".indd": "application/x-indesign",
  ".skp": "application/octet-stream",
  ".dwg": "application/acad",
  ".pdf": "application/pdf",
};

export const FILE_TYPE_LABELS: Record<string, string> = {
  ".3dm": "Rhino",
  ".ai": "Illustrator",
  ".indd": "InDesign",
  ".skp": "SketchUp",
  ".dwg": "AutoCAD",
  ".pdf": "PDF",
};
