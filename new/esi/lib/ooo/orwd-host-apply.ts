/**
 * ORWD host apply contract - Cursor-for-geometry across all CAD hosts.
 * Rhino is the first wedge; Revit / Illustrator / … implement the same loop.
 *
 * @see ../../../../ooo/docs/orwd-cursor-for-geometry.md
 */

export const ORWD_APPLY_AS = [
  "explore_rebuild",
  "explore_only",
  "brief",
  "preview",
  /** Host draws a brief-driven massing into the CAD viewport (not Core Land). */
  "author_preview",
] as const;

export type OrwdApplyAs = (typeof ORWD_APPLY_AS)[number];

/** Normalize API / host apply_as; default is explore + canvas rebuild. */
export function normalizeOrwdApplyAs(value: string | null | undefined): OrwdApplyAs {
  const raw = (value ?? "").trim().toLowerCase();
  if ((ORWD_APPLY_AS as readonly string[]).includes(raw)) return raw as OrwdApplyAs;
  return "explore_rebuild";
}

/**
 * Host loop after the user clicks a visual next row.
 * Pure decision helper - hosts execute Land / explore / author draw themselves.
 */
export function planOrwdHostApply(input: {
  applyAs?: string | null;
  candidateId?: string | null;
  evidenceRecordIds?: string[] | null;
  geometryReady?: boolean | null;
  onMainTimeline: boolean;
}): {
  applyAs: OrwdApplyAs;
  openExplore: boolean;
  landRecordId: string | null;
  landPreviewOnly: boolean;
  captureBrief: boolean;
  /** Host should author temporary viewport geometry from the brief. */
  authorPreview: boolean;
  geometryReady: boolean;
  canAccept: boolean;
} {
  const id = (input.candidateId ?? "").trim();
  let applyAs = normalizeOrwdApplyAs(input.applyAs);

  if (id === "structural-new-explore") applyAs = "explore_only";
  if (id === "structural-set-brief") applyAs = "brief";
  if (id === "structural-author-massing" || id.startsWith("structural-author-massing:"))
    applyAs = "author_preview";

  const evidence = (input.evidenceRecordIds ?? []).filter((x) => !!x?.trim());
  const landRecordId = evidence[0] ?? null;
  const geometryReady =
    input.geometryReady ??
    (applyAs === "author_preview" ||
      ((applyAs === "explore_rebuild" || applyAs === "preview") && evidence.length > 0));

  switch (applyAs) {
    case "explore_only":
      return {
        applyAs,
        openExplore: true,
        landRecordId: null,
        landPreviewOnly: false,
        captureBrief: false,
        authorPreview: false,
        geometryReady: false,
        canAccept: false,
      };
    case "brief":
      return {
        applyAs,
        openExplore: false,
        landRecordId: null,
        landPreviewOnly: false,
        captureBrief: true,
        authorPreview: false,
        geometryReady: false,
        canAccept: false,
      };
    case "author_preview":
      return {
        applyAs,
        openExplore: input.onMainTimeline,
        landRecordId: null,
        landPreviewOnly: false,
        captureBrief: false,
        authorPreview: true,
        geometryReady: true,
        canAccept: true,
      };
    case "preview":
      return {
        applyAs,
        openExplore: false,
        landRecordId,
        landPreviewOnly: true,
        captureBrief: false,
        authorPreview: false,
        geometryReady,
        canAccept: geometryReady,
      };
    case "explore_rebuild":
    default:
      return {
        applyAs: "explore_rebuild",
        openExplore: input.onMainTimeline,
        landRecordId,
        landPreviewOnly: false,
        captureBrief: false,
        authorPreview: false,
        geometryReady,
        canAccept: geometryReady,
      };
  }
}
