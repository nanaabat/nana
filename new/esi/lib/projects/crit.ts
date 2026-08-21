/**
 * Crit = studio looking (comments + Trace) on open Office Hours or Chronicle.
 * Folded sessions are on Pinup, not Crit targets.
 */

export const CRIT_NAME = "Crit";

export const CRIT_COPY =
  "Studio Crit: mark the look, talk on Thread Line. Open Office Hours or a Chronicle Seal.";

export const CRIT_VS_CHECKS = "Checks = workflow. Crit = looking.";

export function critHref(projectId: string, params?: { pinupId?: string | null; momentId?: string | null }): string {
  const base = `/projects/${projectId}?tab=crit`;
  const q = new URLSearchParams();
  if (params?.pinupId) q.set("pinup", params.pinupId);
  if (params?.momentId) q.set("moment", params.momentId);
  const s = q.toString();
  return s ? `${base}&${s}` : base;
}

export function critNextAction(role: string | null | undefined): string {
  switch (String(role || "").trim()) {
    case "reviewer":
      return "Comment and Trace. No Seal or Fold.";
    case "contributor":
      return "Crit open Office Hours, then wait for Fold.";
    case "owner":
    case "maintainer":
      return "Crit, clear Checks, Fold → Pinup.";
    case "viewer":
      return "Watch Crit.";
    default:
      return "Open Crit on this vault.";
  }
}
