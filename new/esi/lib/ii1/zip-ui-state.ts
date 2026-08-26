/**
 * Zip engagement on II.I feed cards.
 *
 * Zip rejoins a viewer's fork vault into the parent vault (Echo PR).
 * Shown only on **parent** vault posts when the viewer has forked that vault.
 * Fork posts in the feed use Fork attribution instead; Zip lives on the parent.
 *
 * Flow: propose (fork owner) → parent accepts/declines in vault → accepted hides Zip.
 */

import type { ZipStatus } from "@/lib/db/zips";

export type Ii1ZipUiState = "hidden" | "propose" | "pending";

export function resolveIi1ZipUiState(input: {
  /** Parent vault id on the post card. */
  projectId?: string | null;
  /** When this card is a published fork, Zip is not on this row. */
  forkParentMomentId?: string | null;
  forkParentHandle?: string | null;
  /** Viewer's fork of the parent vault. */
  viewerForkProjectId?: string | null;
  /** Latest Zip request for viewerForkProjectId. */
  viewerZipStatus?: ZipStatus | null;
}): Ii1ZipUiState {
  const isForkPost = Boolean(input.forkParentMomentId || input.forkParentHandle);
  if (isForkPost) return "hidden";
  if (!input.projectId || !input.viewerForkProjectId) return "hidden";

  const status = input.viewerZipStatus;
  if (status === "open") return "pending";
  if (status === "accepted") return "hidden";
  // declined / conflicted / none → fork owner may propose again
  return "propose";
}

export function ii1ZipRailEnabled(state: Ii1ZipUiState): boolean {
  return state === "propose";
}

export function ii1ZipShowPendingChip(state: Ii1ZipUiState): boolean {
  return state === "pending";
}
