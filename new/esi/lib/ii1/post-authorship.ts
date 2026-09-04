/**
 * II.I post authorship model (display helpers).
 *
 * Collab = co-authors on the same post (header bubbles + "name and name").
 * Fork = derivative from another post/vault (attribution chip, not bubbles).
 * Zip = rejoin a fork vault back to its parent (engagement Zip, not authorship).
 * Repost = reshare without claiming authorship.
 */

export type Ii1AuthorshipPerson = {
  userId?: string;
  handle?: string;
  displayName?: string;
  avatarUrl?: string;
  timeMachineMark?: boolean;
};

export type Ii1PostAuthorshipInput = {
  author?: Ii1AuthorshipPerson | null;
  collaborators?: Ii1AuthorshipPerson[] | null;
  laneAssignments?: Array<
    Ii1AuthorshipPerson & {
      typeIndex?: number;
      userId: string;
    }
  > | null;
  forkParentMomentId?: string | null;
  forkParentHandle?: string | null;
  forkParentAvatarUrl?: string | null;
  forkParentDisplayName?: string | null;
  repostOf?: { targetId: string; originalHandle?: string } | null;
  /** Who reshared this card (feed edge). Header keeps original author + collab bubbles. */
  repostedBy?: Ii1AuthorshipPerson | null;
  likedBy?: Ii1AuthorshipPerson | null;
  viewerForkProjectId?: string | null;
};

function personKey(p: Ii1AuthorshipPerson): string {
  if (p.userId) return `id:${p.userId}`;
  const h = (p.handle ?? "").trim().toLowerCase();
  if (h) return `h:${h}`;
  return `n:${(p.displayName ?? "").trim().toLowerCase()}`;
}

function displayLabel(p: Ii1AuthorshipPerson): string {
  const name = (p.displayName || p.handle || "").trim();
  return name || "Member";
}

/** Co-authors for the header stack (excludes primary author). Deduped. */
export function resolveIi1Collaborators(post: Ii1PostAuthorshipInput): Ii1AuthorshipPerson[] {
  const authorKey = post.author ? personKey(post.author) : "";
  const byKey = new Map<string, Ii1AuthorshipPerson>();

  for (const c of post.collaborators ?? []) {
    const key = personKey(c);
    if (!key || key === authorKey) continue;
    if (!byKey.has(key)) byKey.set(key, c);
  }

  for (const lane of post.laneAssignments ?? []) {
    const key = personKey(lane);
    if (!key || key === authorKey) continue;
    if (!byKey.has(key)) {
      byKey.set(key, {
        userId: lane.userId,
        handle: lane.handle,
        displayName: lane.displayName,
        avatarUrl: lane.avatarUrl,
      });
    }
  }

  return [...byKey.values()];
}

/** Avatar stack: primary author first, then collaborators (cap for chrome). */
export function resolveIi1AuthorStack(
  post: Ii1PostAuthorshipInput,
  opts?: { maxBubbles?: number },
): Ii1AuthorshipPerson[] {
  const max = Math.max(1, opts?.maxBubbles ?? 3);
  const author = post.author
    ? {
        userId: post.author.userId,
        handle: post.author.handle,
        displayName: post.author.displayName,
        avatarUrl: post.author.avatarUrl,
      }
    : null;
  const collabs = resolveIi1Collaborators(post);
  const stack: Ii1AuthorshipPerson[] = [];
  if (author) stack.push(author);
  for (const c of collabs) {
    if (stack.length >= max) break;
    stack.push(c);
  }
  return stack;
}

/**
 * Header names: "Ada", "Ada and Bea", "Ada, Bea, and Cy".
 * When more collaborators than shown in the and-line, append "+N".
 */
export function formatIi1CollabHeaderNames(
  primary: Ii1AuthorshipPerson | null | undefined,
  collaborators: Ii1AuthorshipPerson[],
  opts?: { maxNamed?: number },
): string {
  const primaryLabel = primary ? displayLabel(primary) : "Member";
  if (collaborators.length === 0) return primaryLabel;

  const maxNamed = Math.max(1, opts?.maxNamed ?? 2);
  const named = collaborators.slice(0, maxNamed).map(displayLabel);
  const extra = collaborators.length - named.length;

  if (named.length === 1) {
    return extra > 0
      ? `${primaryLabel} and ${named[0]} +${extra}`
      : `${primaryLabel} and ${named[0]}`;
  }

  const head = named.slice(0, -1).join(", ");
  const last = named[named.length - 1];
  const base = `${primaryLabel}, ${head}, and ${last}`;
  return extra > 0 ? `${base} +${extra}` : base;
}

export function isIi1ForkAttribution(post: Ii1PostAuthorshipInput): boolean {
  return Boolean(post.forkParentMomentId || post.forkParentHandle);
}

/** Parent author for the small fork-from circle after the Fork chip. */
export function resolveIi1ForkParentPerson(
  post: Ii1PostAuthorshipInput,
): Ii1AuthorshipPerson | null {
  const handle = (post.forkParentHandle ?? "").trim().replace(/^@+/, "");
  if (!handle) return null;
  return {
    handle,
    displayName: (post.forkParentDisplayName ?? "").trim() || handle,
    avatarUrl: post.forkParentAvatarUrl ?? undefined,
  };
}

export function isIi1RepostAttribution(post: Ii1PostAuthorshipInput): boolean {
  return Boolean(post.repostOf?.targetId);
}

/** Reshare card: original co-authors stay in the header; reposter is a top attribution row. */
export function isIi1RepostCard(post: Ii1PostAuthorshipInput): boolean {
  return Boolean(post.repostedBy?.handle || post.repostedBy?.userId);
}

/** Following-like surfacing uses the same header swap as repost. */
export function isIi1LikedSurfacingCard(post: Ii1PostAuthorshipInput): boolean {
  return Boolean(post.likedBy?.handle || post.likedBy?.userId);
}

/**
 * Header authorship for display. Repost / liked surfacing keeps the original author;
 * the reposter or liker appears in a separate attribution row above the header.
 */
export function resolveIi1HeaderAuthor(post: Ii1PostAuthorshipInput): Ii1AuthorshipPerson | null {
  return post.author ?? null;
}
