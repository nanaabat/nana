/**
 * Line = II.I talk identity across web + Desktop.
 * Vault Line = private WhatsApp-style room for vault members.
 * Direct Line = @you ↔ @them (II.I DMs).
 * Thread Line = critique/comments on an Office Hours session or Seal (Twitter-thread shape).
 */

export type LineKind = "vault" | "direct" | "thread";

export const LINE_PRODUCT_NAME = "Line";

export const VAULT_LINE_COPY =
  "Vault Line is private talk for everyone on this vault. Same @username as II.I. Desktop and web share this room.";

export const THREAD_LINE_COPY =
  "Thread Line is critique on this Office Hours session. Replies stay on the design moment. Message @someone opens Direct Line.";

export const DIRECT_LINE_COPY =
  "Direct Line is 1:1 with an @username. II.I Messages and Desktop open the same threads.";

export const LINE_INBOX_HREF = "/dashboard";

/** Owner II.I Messages tab (Direct Line). Handle optional until profile loads. */
export function directLineInboxHref(handle?: string | null): string {
  const h = String(handle || "").trim().replace(/^@/, "");
  if (!h) return LINE_INBOX_HREF;
  return `/u/${encodeURIComponent(h)}?tab=messages`;
}

export function lineKindLabel(kind: LineKind): string {
  switch (kind) {
    case "vault":
      return "Vault Line";
    case "direct":
      return "Direct Line";
    case "thread":
      return "Thread Line";
    default:
      return "Line";
  }
}

/** Encode an Office Hours chip so Desk/web can deep-link from Vault Line. */
export function encodePinupLineChip(params: {
  pinupId: string;
  title?: string | null;
}): string {
  const title = String(params.title || "Office Hours").trim() || "Office Hours";
  return `📌 Office Hours ${title}\nline-pinup:${params.pinupId}`;
}

export function parsePinupLineChip(body: string): { pinupId: string; title: string } | null {
  const text = String(body || "");
  const lines = text.split("\n");
  let title = "";
  let pinupId = "";
  for (const line of lines) {
    if (!title && /^📌\s*Office Hours\b/i.test(line)) {
      title = line.replace(/^📌\s*Office Hours\s*/i, "").trim();
      continue;
    }
    if (!title && /^📌\s*Pinup\b/i.test(line)) {
      title = line.replace(/^📌\s*Pinup\s*/i, "").trim();
      continue;
    }
    if (!pinupId && /^line-pinup:/i.test(line)) {
      pinupId = line.replace(/^line-pinup:/i, "").trim();
    }
  }
  if (!pinupId) return null;
  return { pinupId, title: title || "Office Hours" };
}

export function vaultLineHref(projectId: string): string {
  return `/projects/${projectId}?tab=people&line=vault`;
}

export function threadLineHref(projectId: string, pinupId: string): string {
  return `/projects/${projectId}?tab=office_hours&pinup=${encodeURIComponent(pinupId)}&line=thread`;
}

export function vaultLineOpenedPing(params: {
  actorLabel: string;
  pinupTitle: string;
  pinupId: string;
}): string {
  const who = String(params.actorLabel || "Someone").trim() || "Someone";
  const title = String(params.pinupTitle || "a session").trim() || "a session";
  return `${encodePinupLineChip({ pinupId: params.pinupId, title })}\n${who} opened Office Hours ${title}. Critique on the Thread Line.`;
}

export function vaultLineFoldedPing(params: {
  actorLabel: string;
  pinupTitle: string;
  pinupId: string;
  sheetKey?: string | null;
}): string {
  const who = String(params.actorLabel || "Someone").trim() || "Someone";
  const title = String(params.pinupTitle || "a session").trim() || "a session";
  const sheet = String(params.sheetKey || "").trim();
  const pull = sheet ? ` Pull ${sheet}.` : " Pull the sheet.";
  return `${encodePinupLineChip({ pinupId: params.pinupId, title })}\n${who} folded ${title} to main.${pull} See Pinup for folders and updates on main.`;
}

export function normalizeLineQuery(raw: string | null | undefined): LineKind | null {
  const t = String(raw || "").trim().toLowerCase();
  if (t === "vault" || t === "room") return "vault";
  if (t === "thread" || t === "critique") return "thread";
  if (t === "direct" || t === "dm") return "direct";
  return null;
}
