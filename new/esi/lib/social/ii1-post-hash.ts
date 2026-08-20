/** Parse `#ii1-post-{id}` or `#ii1-post-{id}:comments` from location hash. */
export function parseIi1PostHash(rawHash: string): {
  postId: string;
  openComments: boolean;
} | null {
  const hash = rawHash.replace(/^#/, "").trim();
  if (!hash.startsWith("ii1-post-")) return null;
  const rest = hash.slice("ii1-post-".length);
  const [postId, flag] = rest.split(":");
  if (!postId) return null;
  return { postId, openComments: flag === "comments" };
}

export function buildIi1PostHash(postId: string, openComments = false): string {
  const base = `ii1-post-${postId}`;
  return openComments ? `${base}:comments` : base;
}

/** Same destination as tapping a username post: profile + expanded card. */
export function ii1PostProfileHref(handle: string, postId: string, openComments = false): string {
  return `/u/${encodeURIComponent(handle)}#${buildIi1PostHash(postId, openComments)}`;
}

/** Update the URL hash without a full navigation (profile post deep links). */
export function syncIi1PostHash(postId: string | null, openComments = false): void {
  if (typeof window === "undefined") return;
  const base = `${window.location.pathname}${window.location.search}`;
  if (!postId) {
    window.history.replaceState(null, "", base);
    return;
  }
  window.history.replaceState(null, "", `${base}#${buildIi1PostHash(postId, openComments)}`);
}
