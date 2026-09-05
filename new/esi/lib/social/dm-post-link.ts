/** Parse II.I post permalinks embedded in DM bodies (Send share). */

export type DmPostShare = {
  postId: string;
  caption: string;
  link: string;
};

const POST_LINK_RE = /\/m\/([a-zA-Z0-9_-]+)/;

export function extractPostIdFromHref(href: string): string | null {
  const match = href.trim().match(POST_LINK_RE);
  return match?.[1] ?? null;
}

/** Returns share metadata when the body ends with (or contains) an `/m/{id}` link. */
export function parseDmPostShare(body: string): DmPostShare | null {
  const trimmed = body.trim();
  if (!trimmed) return null;

  const lines = trimmed.split("\n").map((l) => l.trim()).filter(Boolean);
  if (lines.length === 0) return null;

  let linkLineIdx = -1;
  let postId: string | null = null;
  for (let i = lines.length - 1; i >= 0; i -= 1) {
    const id = extractPostIdFromHref(lines[i] ?? "");
    if (id) {
      linkLineIdx = i;
      postId = id;
      break;
    }
  }
  if (!postId || linkLineIdx < 0) return null;

  const link = lines[linkLineIdx] ?? "";
  const caption = lines.filter((_, idx) => idx !== linkLineIdx).join("\n").trim();
  return { postId, caption, link };
}

import { displayChainBody, parseChainReply } from "@/lib/projects/chain-reply";

/** Inbox preview line for threads whose last message is a shared post. */
export function dmThreadPreviewLabel(body?: string): string {
  if (!body?.trim()) return "Say hello";
  const visible = displayChainBody(body);
  if (parseDmPostShare(visible) || parseDmPostShare(body)) return "Shared a process";
  if (parseChainReply(body)) {
    const one = visible.replace(/\s+/g, " ").trim() || "Reply";
    return one.length > 72 ? `${one.slice(0, 72)}…` : one;
  }
  const oneLine = visible.replace(/\s+/g, " ").trim();
  return oneLine.length > 72 ? `${oneLine.slice(0, 72)}…` : oneLine;
}
