/**
 * Author Add on (Line text Time Machine).
 *
 * Model (learn from X / Threads, keep OOO Seal spirit):
 * - X: author continues a thread; posts stay linked on a chronological spine.
 * - Threads: author continues own post; one object to scrub.
 * - Ours: never soft-rewrite a Dropped body. Each Add on is an immutable tip
 *   linked via reply_to_line_id / root_line_id (same chain as Seal), so prior
 *   text stays readable. Seal = anyone joining the chain; Add on = author-only
 *   continuation of their own tip.
 *
 * Follow-up (deferred): dedicated scrub UI (hover / up-down through author tips only),
 * feed tip promotion of latest author moment, and optional compare of two text tips.
 */

export type LineAddonIdentity = {
  userId: string;
  active?: boolean;
};

export type LineAddonMoment = LineAddonIdentity & {
  id: string;
  replyToLineId?: string | null;
  rootLineId?: string | null;
  createdAt?: string;
  body?: string;
};

/** Author may Add on only to their own active Line tip (never rewrite; never others). */
export function canAuthorAddOn(
  line: LineAddonIdentity,
  viewerUserId: string | null | undefined,
): boolean {
  const viewer = String(viewerUserId || "").trim();
  if (!viewer) return false;
  if (line.active === false) return false;
  return String(line.userId || "").trim() === viewer;
}

/** A chain reply is an author Add on when the same person owns the root Drop. */
export function isAuthorLineAddon(
  moment: Pick<LineAddonMoment, "userId" | "replyToLineId">,
  rootAuthorUserId: string | null | undefined,
): boolean {
  const rootAuthor = String(rootAuthorUserId || "").trim();
  if (!rootAuthor) return false;
  if (!moment.replyToLineId) return false;
  return String(moment.userId || "").trim() === rootAuthor;
}

export function partitionLineChainMoments<T extends LineAddonMoment>(
  root: Pick<LineAddonMoment, "userId" | "id">,
  replies: T[],
): { authorAddons: T[]; communitySeals: T[] } {
  const authorAddons: T[] = [];
  const communitySeals: T[] = [];
  for (const row of replies) {
    if (isAuthorLineAddon(row, root.userId)) authorAddons.push(row);
    else communitySeals.push(row);
  }
  return { authorAddons, communitySeals };
}

/** Latest author tip in the chain (root if no author Add ons yet). */
export function latestAuthorTextTip<T extends LineAddonMoment>(
  root: T,
  replies: T[],
): T {
  const { authorAddons } = partitionLineChainMoments(root, replies);
  if (authorAddons.length === 0) return root;
  return authorAddons[authorAddons.length - 1]!;
}

/**
 * Parent id for a new author Add on: attach to the latest author tip so the
 * spine stays chronological (Seal-like moments), not a silent overwrite.
 */
export function resolveAuthorAddonParentId(
  root: LineAddonMoment,
  replies: LineAddonMoment[],
): string {
  return latestAuthorTextTip(root, replies).id;
}

export function formatAuthorAddonCount(n: number): string {
  if (n <= 0) return "";
  return n === 1 ? "1 add-on" : `${n} add-ons`;
}
