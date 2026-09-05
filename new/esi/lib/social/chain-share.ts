/**
 * Unified Chains share card: Line, process, vault, Chronicle.
 * Encodes into the message body so every chain kind (DM, vault, group, lounge) can parse it.
 */

import { parseChronicleMomentChip } from "@/lib/projects/line";
import { parseLineWorkRef } from "@/lib/ii1/line-work-ref";

const POST_LINK_RE = /\/m\/([a-zA-Z0-9_-]+)/;

function extractPostIdFromHref(href: string): string | null {
  const match = href.trim().match(POST_LINK_RE);
  return match?.[1] ?? null;
}

export const CHAIN_SHARE_KINDS = ["line", "process", "vault", "chronicle"] as const;
export type ChainShareKind = (typeof CHAIN_SHARE_KINDS)[number];

export type ChainShareCard = {
  kind: ChainShareKind;
  id: string;
  href: string;
  caption: string;
  title: string;
  handle?: string;
  authorName?: string;
  avatarUrl?: string;
  mediaUrl?: string;
  mediaIsVideo?: boolean;
};

const SHARE_MARK = "line-share:";

export function isChainShareKind(value: unknown): value is ChainShareKind {
  return typeof value === "string" && (CHAIN_SHARE_KINDS as readonly string[]).includes(value);
}

export function chainShareKindLabel(kind: ChainShareKind): string {
  switch (kind) {
    case "line":
      return "Line";
    case "process":
      return "Process";
    case "vault":
      return "Vault";
    case "chronicle":
      return "Chronicle";
    default:
      return "Share";
  }
}

export function chainSharePreviewLabel(kind: ChainShareKind): string {
  switch (kind) {
    case "line":
      return "Shared a Line";
    case "process":
      return "Shared a process";
    case "vault":
      return "Shared a vault";
    case "chronicle":
      return "Shared a Chronicle moment";
    default:
      return "Shared";
  }
}

/** In-app path only. Never a third-party search URL. */
export function chainShareInAppHref(card: Pick<ChainShareCard, "kind" | "id" | "href">): string {
  const href = String(card.href || "").trim();
  if (href.startsWith("/")) return href;
  if (card.kind === "process" && card.id) return `/m/${encodeURIComponent(card.id)}`;
  if (card.kind === "line" && card.id) return `/explore/line?line=${encodeURIComponent(card.id)}`;
  if (card.kind === "vault" && card.id) {
    return `/projects/${encodeURIComponent(card.id)}?tab=people`;
  }
  if (card.kind === "chronicle" && card.id) {
    return `/projects/${encodeURIComponent(card.id)}?tab=chronicle`;
  }
  return "/explore/line?surface=inbox";
}

export function chainShareFooter(card: ChainShareCard): { title: string; destination: string } {
  const kind = chainShareKindLabel(card.kind);
  const handle = card.handle ? `@${card.handle.replace(/^@/, "")}` : "";
  const who = card.authorName?.trim() || handle;
  const title = who ? `${who} on ${kind}` : kind;
  /** Friendly CTA only. Never surface raw `/m/{uuid}` paths in the bubble. */
  const destination =
    card.kind === "process"
      ? "Open process"
      : card.kind === "line"
        ? "Open Line"
        : card.kind === "vault"
          ? "Open vault"
          : card.kind === "chronicle"
            ? "Open Chronicle"
            : "Open";
  return { title, destination };
}

/** True when a caption is only a bare process path (legacy paste). */
export function isBareProcessPathCaption(caption: string): boolean {
  const t = String(caption || "").trim();
  if (!t) return false;
  return /^https?:\/\/[^/\s]+\/m\/[a-zA-Z0-9_-]+\/?$/i.test(t) || /^\/m\/[a-zA-Z0-9_-]+\/?$/i.test(t);
}

function field(line: string, key: string): string | null {
  const prefix = `${key}:`;
  if (!line.startsWith(prefix)) return null;
  return line.slice(prefix.length).trim();
}

export function encodeChainShare(input: {
  kind: ChainShareKind;
  id: string;
  href: string;
  caption?: string;
  title?: string;
  handle?: string;
  authorName?: string;
  avatarUrl?: string;
  mediaUrl?: string;
  mediaIsVideo?: boolean;
}): string {
  const id = String(input.id || "").trim();
  const href = chainShareInAppHref({ kind: input.kind, id, href: input.href });
  const lines = [
    `${SHARE_MARK}${input.kind}`,
    `id:${id}`,
    `href:${href}`,
  ];
  const title = String(input.title || "").trim();
  const caption = String(input.caption || "").trim();
  if (title) lines.push(`title:${title.slice(0, 160)}`);
  if (caption && caption !== title) lines.push(`caption:${caption.slice(0, 280)}`);
  if (input.handle) lines.push(`handle:${input.handle.replace(/^@/, "").trim()}`);
  if (input.authorName) lines.push(`author:${String(input.authorName).trim().slice(0, 80)}`);
  if (input.avatarUrl) lines.push(`avatar:${String(input.avatarUrl).trim()}`);
  if (input.mediaUrl) lines.push(`media:${String(input.mediaUrl).trim()}`);
  if (input.mediaIsVideo) lines.push("video:1");
  return lines.join("\n");
}

function parseStructuredShare(body: string): ChainShareCard | null {
  const lines = String(body || "").split("\n").map((l) => l.trim());
  const mark = lines.find((l) => l.startsWith(SHARE_MARK));
  if (!mark) return null;
  const kindRaw = mark.slice(SHARE_MARK.length).trim();
  if (!isChainShareKind(kindRaw)) return null;
  let id = "";
  let href = "";
  let title = "";
  let caption = "";
  let handle: string | undefined;
  let authorName: string | undefined;
  let avatarUrl: string | undefined;
  let mediaUrl: string | undefined;
  let mediaIsVideo = false;
  for (const line of lines) {
    id = field(line, "id") ?? id;
    href = field(line, "href") ?? href;
    title = field(line, "title") ?? title;
    caption = field(line, "caption") ?? caption;
    handle = field(line, "handle") ?? handle;
    authorName = field(line, "author") ?? authorName;
    avatarUrl = field(line, "avatar") ?? avatarUrl;
    mediaUrl = field(line, "media") ?? mediaUrl;
    if (line === "video:1") mediaIsVideo = true;
  }
  if (!id && !href) return null;
  const card: ChainShareCard = {
    kind: kindRaw,
    id: id || href,
    href: href || "/",
    caption: caption || title,
    title: title || caption || chainShareKindLabel(kindRaw),
    handle,
    authorName,
    avatarUrl,
    mediaUrl,
    mediaIsVideo,
  };
  card.href = chainShareInAppHref(card);
  if (card.kind === "process" && !card.mediaUrl && card.id) {
    card.mediaUrl = `/m/${encodeURIComponent(card.id)}/opengraph-image`;
  }
  return card;
}

function parseLegacyPostShare(body: string): ChainShareCard | null {
  const trimmed = String(body || "").trim();
  if (!trimmed) return null;
  const lines = trimmed.split("\n").map((l) => l.trim()).filter(Boolean);
  let link = "";
  let postId: string | null = null;
  for (let i = lines.length - 1; i >= 0; i -= 1) {
    const id = extractPostIdFromHref(lines[i] ?? "");
    if (id) {
      link = lines[i] ?? "";
      postId = id;
      lines.splice(i, 1);
      break;
    }
  }
  if (!postId) return null;
  const caption = lines.join("\n").trim();
  const href = `/m/${encodeURIComponent(postId)}`;
  return {
    kind: "process",
    id: postId,
    href,
    caption,
    title: caption || "Process",
    mediaUrl: `${href}/opengraph-image`,
  };
}

function parseLegacyWorkRef(body: string, vaultProjectId?: string | null): ChainShareCard | null {
  const moment = parseChronicleMomentChip(body);
  if (moment) {
    const projectId = String(vaultProjectId || "").trim();
    const href = projectId
      ? `/projects/${encodeURIComponent(projectId)}?tab=chronicle#state-${encodeURIComponent(moment.stateId)}`
      : `/explore/line?surface=inbox`;
    return {
      kind: "chronicle",
      id: moment.stateId,
      href,
      caption: moment.title,
      title: moment.title,
    };
  }
  const ref = parseLineWorkRef(body);
  if (!ref) return null;
  const kind: ChainShareKind =
    ref.kind === "moment_post" ? "process" : ref.kind === "line_fork" ? "line" : ref.kind === "vault" ? "vault" : "chronicle";
  const href = ref.path.startsWith("/") ? ref.path : `/${ref.path}`;
  return {
    kind,
    id: ref.id,
    href: chainShareInAppHref({ kind, id: ref.id, href }),
    caption: ref.caption,
    title: ref.caption || chainShareKindLabel(kind),
    mediaUrl: kind === "process" ? `/m/${encodeURIComponent(ref.id)}/opengraph-image` : undefined,
  };
}

export function parseChainShare(
  body: string,
  ctx?: { vaultProjectId?: string | null },
): ChainShareCard | null {
  return (
    parseStructuredShare(body) ||
    parseLegacyPostShare(body) ||
    parseLegacyWorkRef(body, ctx?.vaultProjectId)
  );
}

export function isInAppChainHref(href: string): boolean {
  const path = String(href || "").trim();
  if (!path.startsWith("/")) return false;
  if (/^https?:\/\//i.test(path)) return false;
  if (/google\./i.test(path)) return false;
  return (
    path.startsWith("/m/") ||
    path.startsWith("/explore/line") ||
    path.startsWith("/projects/") ||
    path.startsWith("/u/")
  );
}
