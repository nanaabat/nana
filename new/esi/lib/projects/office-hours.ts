/**
 * Office Hours = open proposal only (like an open PR).
 * Folded sessions leave Office Hours and appear on Pinup.
 */

export const OFFICE_HOURS_NAME = "Office Hours";

export const OFFICE_HOURS_COPY =
  "Open proposals on a lane. Fold moves them to Pinup.";

export const OFFICE_HOURS_VS_PINUP =
  "Office Hours = open. Pinup = Folded.";

export const OFFICE_HOURS_VS_LINE =
  "Vault Line = day talk. Thread Line = Crit on one open Office Hours.";

export const OFFICE_HOURS_TRACE_COPY =
  "Trace marks a look without changing the CAD file.";

export const OFFICE_HOURS_CHRONICLE_COPY =
  "Crit on a Chronicle Seal, or on open Office Hours.";

export type OfficeHoursTargetKind = "chronicle" | "office_hours" | "seal";

export function officeHoursHref(
  projectId: string,
  params?: {
    pinupId?: string | null;
    momentId?: string | null;
  }
): string {
  const base = `/projects/${projectId}?tab=office_hours`;
  const q = new URLSearchParams();
  if (params?.pinupId) q.set("pinup", params.pinupId);
  if (params?.momentId) q.set("moment", params.momentId);
  const s = q.toString();
  return s ? `${base}&${s}` : base;
}

export function officeHoursNextAction(role: string | null | undefined): string {
  switch (String(role || "").trim()) {
    case "reviewer":
      return "Join open Office Hours. Crit only.";
    case "contributor":
      return "Seal on your lane, then open Office Hours.";
    case "owner":
    case "maintainer":
      return "Clear Checks, Fold, then Pinup.";
    case "viewer":
      return "Watch only.";
    default:
      return "Open Office Hours for open proposals.";
  }
}
