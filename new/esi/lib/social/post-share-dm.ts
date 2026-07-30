/** Share an II.I post into platform DMs (menu pick or drag-drop). */

import { buildPostPermalink } from "@/lib/social/share-links";

export const ESI_II1_POST_SHARE_MIME = "application/x-esi-ii1-post";
export const ESI_PENDING_POST_SHARE_EVENT = "esi:ii1-pending-post-share";
const PENDING_STORAGE_KEY = "esi.ii1.pendingPostShare";

export type Ii1PostSharePayload = {
  handle: string;
  postId: string;
  caption?: string;
};

export function normalizePostSharePayload(
  raw: Partial<Ii1PostSharePayload> | null | undefined,
): Ii1PostSharePayload | null {
  if (!raw) return null;
  const handle = typeof raw.handle === "string" ? raw.handle.replace(/^@/, "").trim() : "";
  const postId = typeof raw.postId === "string" ? raw.postId.trim() : "";
  if (!handle || !postId) return null;
  const caption =
    typeof raw.caption === "string" && raw.caption.trim() ? raw.caption.trim().slice(0, 180) : undefined;
  return { handle, postId, caption };
}

/** Compact DM body: attribution, optional caption, deep link that snaps to the post. */
export function buildPostShareDmBody(input: {
  origin: string;
  handle: string;
  postId: string;
  caption?: string;
}): string {
  const handle = input.handle.replace(/^@/, "").trim();
  const permalink = buildPostPermalink(input.origin, handle, input.postId);
  const caption = (input.caption ?? "").trim().replace(/\s+/g, " ").slice(0, 140);
  const lines = [`From @${handle}`];
  if (caption) lines.push(caption);
  lines.push("", permalink);
  return lines.join("\n");
}

export function writePostShareToDataTransfer(
  dt: DataTransfer,
  payload: Ii1PostSharePayload,
  origin: string,
): void {
  const normalized = normalizePostSharePayload(payload);
  if (!normalized) return;
  const json = JSON.stringify(normalized);
  const permalink = buildPostPermalink(origin, normalized.handle, normalized.postId);
  dt.setData(ESI_II1_POST_SHARE_MIME, json);
  dt.setData("application/json", json);
  dt.setData("text/uri-list", permalink);
  dt.setData("text/plain", buildPostShareDmBody({ origin, ...normalized }));
  dt.effectAllowed = "copy";
}

export function readPostShareFromDataTransfer(dt: DataTransfer): Ii1PostSharePayload | null {
  const typed = dt.getData(ESI_II1_POST_SHARE_MIME) || dt.getData("application/json");
  if (typed) {
    try {
      return normalizePostSharePayload(JSON.parse(typed) as Partial<Ii1PostSharePayload>);
    } catch {
      // fall through
    }
  }
  return null;
}

export function dataTransferHasPostShare(dt: DataTransfer): boolean {
  const types = Array.from(dt.types || []);
  return types.includes(ESI_II1_POST_SHARE_MIME) || types.includes("application/json");
}

export function setPendingPostShare(payload: Ii1PostSharePayload): void {
  const normalized = normalizePostSharePayload(payload);
  if (!normalized || typeof window === "undefined") return;
  try {
    sessionStorage.setItem(PENDING_STORAGE_KEY, JSON.stringify(normalized));
  } catch {
    // private mode / quota
  }
  window.dispatchEvent(
    new CustomEvent<Ii1PostSharePayload>(ESI_PENDING_POST_SHARE_EVENT, { detail: normalized }),
  );
}

export function consumePendingPostShare(): Ii1PostSharePayload | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(PENDING_STORAGE_KEY);
    if (!raw) return null;
    sessionStorage.removeItem(PENDING_STORAGE_KEY);
    return normalizePostSharePayload(JSON.parse(raw) as Partial<Ii1PostSharePayload>);
  } catch {
    return null;
  }
}

export function peekPendingPostShare(): Ii1PostSharePayload | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(PENDING_STORAGE_KEY);
    if (!raw) return null;
    return normalizePostSharePayload(JSON.parse(raw) as Partial<Ii1PostSharePayload>);
  } catch {
    return null;
  }
}

/** Split message body into text / link segments for bubble rendering. */
export function splitMessageBodyLinks(
  body: string,
): Array<{ type: "text" | "link"; value: string }> {
  const re = /(https?:\/\/[^\s]+)/g;
  const parts: Array<{ type: "text" | "link"; value: string }> = [];
  let last = 0;
  let match: RegExpExecArray | null;
  while ((match = re.exec(body)) != null) {
    if (match.index > last) {
      parts.push({ type: "text", value: body.slice(last, match.index) });
    }
    parts.push({ type: "link", value: match[1]! });
    last = match.index + match[1]!.length;
  }
  if (last < body.length) parts.push({ type: "text", value: body.slice(last) });
  if (parts.length === 0) parts.push({ type: "text", value: body });
  return parts;
}

export async function sendPostShareToPeer(input: {
  peerHandle: string;
  origin: string;
  handle: string;
  postId: string;
  caption?: string;
  threadId?: string;
}): Promise<{ threadId: string; peerHandle: string }> {
  const peerHandle = input.peerHandle.replace(/^@/, "").trim();
  if (!peerHandle) throw new Error("Choose someone to message");

  let threadId = input.threadId?.trim() || "";
  if (!threadId) {
    const start = await fetch("/api/messages", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ handle: peerHandle }),
    });
    const startData = await start.json().catch(() => ({}));
    if (start.status === 401) throw new Error("Sign in to share into Messages");
    if (!start.ok) {
      throw new Error(
        typeof startData?.message === "string" ? startData.message : "Could not open conversation",
      );
    }
    if (typeof startData.threadId !== "string") throw new Error("Could not open conversation");
    threadId = startData.threadId;
  }

  const body = buildPostShareDmBody({
    origin: input.origin,
    handle: input.handle,
    postId: input.postId,
    caption: input.caption,
  });

  const send = await fetch(`/api/messages/${encodeURIComponent(threadId)}`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ body }),
  });
  const sendData = await send.json().catch(() => ({}));
  if (send.status === 401) throw new Error("Sign in to share into Messages");
  if (!send.ok) {
    throw new Error(typeof sendData?.message === "string" ? sendData.message : "Could not send");
  }
  return { threadId, peerHandle };
}
