/**
 * Options shown on Create project (design-oriented).
 */

export const DESIGN_LICENSES = [
  { value: "none", label: "No license" },
  { value: "all-rights-reserved", label: "All rights reserved" },
  { value: "cc-by-4.0", label: "CC BY 4.0 (share with credit)" },
  { value: "cc-by-nc-4.0", label: "CC BY-NC 4.0 (non-commercial)" },
  { value: "cc-by-sa-4.0", label: "CC BY-SA 4.0 (share-alike)" },
  { value: "cc0-1.0", label: "CC0 (public domain dedication)" },
] as const;

export const DESIGN_TEMPLATES = [
  { value: "none", label: "No template" },
  { value: "portfolio-showcase", label: "Portfolio showcase" },
  { value: "client-handoff", label: "Client handoff" },
  { value: "studio-research", label: "Studio / research" },
  { value: "competition-pitch", label: "Competition / pitch" },
] as const;

/** Max words for short description (shown on cards). */
export const DESCRIPTION_MAX_WORDS = 200;
