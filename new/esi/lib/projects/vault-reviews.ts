/**
 * Engine may keep pull_requests rows. Designer copy is Pinup / Fold / Critique.
 */

import { foldCopy, pinupListLine, pinupStatusLabel } from "@/lib/projects/pinup";

export function reviewStatusLabel(status: string): string {
  return pinupStatusLabel(status);
}

export function reviewMergeCopy(sheetOrExt: string | null | undefined): {
  human_required: boolean;
  message: string;
} {
  const fold = foldCopy(String(sheetOrExt || ""));
  return { human_required: fold.needs_host, message: fold.message };
}

export function reviewListLine(p: {
  title: string;
  source_branch?: string | null;
  target_branch?: string | null;
  status: string;
}): string {
  return pinupListLine({
    title: p.title,
    source_lane_key: p.source_branch,
    target_lane_key: p.target_branch,
    status: p.status,
  });
}

export const OPEN_REVIEW_DENIED = "You do not have permission to open Office Hours.";
export const MERGE_TO_MAIN_DENIED = "You do not have permission to Fold to main.";
export const VIEWER_REVIEW_COMMENT_DENIED = "Viewers cannot critique Office Hours.";

export function mergeBlockedByDesignChecks(
  checks: Array<{ check_name?: string; status?: string; severity?: string }>
): { blocked: boolean; human_required: boolean; message: string } {
  const blocking = checks.filter(
    (c) => String(c.status || "") === "fail" && String(c.severity || "") === "error"
  );
  if (!blocking.length) return { blocked: false, human_required: false, message: "" };
  const human = blocking.some((c) => String(c.check_name || "") === "format_capability_gate");
  return {
    blocked: true,
    human_required: human,
    message: human
      ? reviewMergeCopy("building.3dm").message
      : "Office Hours has blocking design checks. Resolve checks before Fold to main.",
  };
}

export function mergeApprovalsMet(approvals: number, required: number): boolean {
  return approvals >= Math.max(1, Number(required || 1));
}
