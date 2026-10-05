/**
 * Line = talk identity across web + Desktop (text time machine).
 * Vault Line = group talk for all vault collaborators (vault_chat_messages).
 * Direct Line = 1:1 with one collaborator (esi_dm_threads).
 * Crit Line = critique on an Office Hours session or Seal.
 *
 * Vault Thread (optional sheet grouping) is a separate family. See lib/vault/core-model.ts.
 */

import type { ChainInboxFolder } from "@/lib/projects/line-inbox";

export type LineKind = "vault" | "direct" | "thread" | "group" | "lounge" | "beta";

export const LINE_PRODUCT_NAME = "Line";

/** Group chain copy for vault People tab (GOS language, no host branding). Keep this off the People UI. */
export const VAULT_CHAIN_COPY =
  "Vault chain is the group thread for everyone on this vault. Desktop and web share the same chain.";

/** @deprecated Use VAULT_CHAIN_COPY in vault People UI. */
export const VAULT_LINE_COPY = VAULT_CHAIN_COPY;

export const CRIT_LINE_COPY =
  "Crit Line is critique on this Office Hours session. Replies stay on the design moment. Message opens a Direct Line.";

/** @deprecated Use CRIT_LINE_COPY. Crit Line is not Vault Thread. */
export const THREAD_LINE_COPY = CRIT_LINE_COPY;

/** Direct chain copy for vault People tab. */
export const DIRECT_CHAIN_COPY =
  "Direct chain is 1:1 with a collaborator. Pick someone from People to open a chain.";

export const CHRONICLE_MOMENT_DRAG_TYPE = "application/x-esi-chronicle-moment";

export type ChronicleMomentDrag = {
  projectId: string;
  stateId: string;
  title: string;
  kind?: "moment" | "seal";
};

const VAULT_CHAIN_THREAD_PREFIX = "vault:";

/** @deprecated Use DIRECT_CHAIN_COPY in vault People UI. */
export const DIRECT_LINE_COPY = DIRECT_CHAIN_COPY;

export const CHAINS_INBOX_HREF = "/explore/line?surface=inbox";

/** @deprecated Use CHAINS_INBOX_HREF. */
export const LINE_INBOX_HREF = CHAINS_INBOX_HREF;

/** Open the viewer's Chains inbox, optionally bootstrapping a direct chain with one peer. */
export function directChainHref(peerHandle?: string | null): string {
  const h = String(peerHandle || "")
    .trim()
    .replace(/^@/, "");
  if (!h) return CHAINS_INBOX_HREF;
  return `/explore/line?surface=inbox&peer=${encodeURIComponent(h)}`;
}

/** @deprecated Use directChainHref. */
export function directLineInboxHref(handle?: string | null): string {
  return directChainHref(handle);
}

/** Vault group chain deep link (People tab, vault chain panel). Canonical home. */
export function vaultGroupChainHref(projectId: string): string {
  return vaultLineHref(projectId);
}

/** Same vault chain, opened inside Line → Chains. Messages still live on the vault. */
export function vaultChainInboxHref(projectId: string): string {
  const id = String(projectId || "").trim();
  if (!id) return CHAINS_INBOX_HREF;
  return `${CHAINS_INBOX_HREF}&vault=${encodeURIComponent(id)}`;
}

export function groupChainInboxHref(chainId: string): string {
  const id = String(chainId || "").trim().replace(/^group:/, "");
  if (!id) return CHAINS_INBOX_HREF;
  return `${CHAINS_INBOX_HREF}&group=${encodeURIComponent(id)}`;
}

export function chainInboxHref(opts?: {
  folder?: ChainInboxFolder;
  threadId?: string | null;
}): string {
  const params = new URLSearchParams();
  params.set("surface", "inbox");
  const folder = opts?.folder;
  if (folder) params.set("folder", folder);
  const threadId = String(opts?.threadId || "").trim();
  if (threadId) params.set("thread", threadId);
  return `/explore/line?${params.toString()}`;
}

export function loungeChainInboxHref(threadId?: string | null): string {
  return chainInboxHref({ folder: "lounge", threadId });
}

export function betaChainInboxHref(): string {
  return chainInboxHref({ folder: "lounge", threadId: "lounge:announcements" });
}

export function teamChainInboxHref(threadId?: string | null): string {
  return chainInboxHref({ folder: "team", threadId });
}

export function doudsChainInboxHref(threadId?: string | null): string {
  return chainInboxHref({ folder: "douds", threadId });
}

export function vaultChainThreadId(projectId: string): string {
  return `${VAULT_CHAIN_THREAD_PREFIX}${String(projectId || "").trim()}`;
}

export function parseVaultChainThreadId(id: string | null | undefined): string | null {
  const raw = String(id || "").trim();
  if (!raw.startsWith(VAULT_CHAIN_THREAD_PREFIX)) return null;
  const projectId = raw.slice(VAULT_CHAIN_THREAD_PREFIX.length).trim();
  return projectId || null;
}

export function lineKindLabel(kind: LineKind): string {
  switch (kind) {
    case "vault":
      return "Vault chain";
    case "direct":
      return "Direct chain";
    case "thread":
      return "Thread Line";
    case "group":
      return "Group chain";
    case "lounge":
      return "Lounge chain";
    case "beta":
      return "Beta chain";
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

export function encodeChronicleMomentChip(params: {
  projectId?: string;
  stateId: string;
  title?: string | null;
}): string {
  const title = String(params.title || "Moment").trim() || "Moment";
  return `📌 Chronicle ${title}\nline-moment:${params.stateId}`;
}

export function parseChronicleMomentChip(body: string): { stateId: string; title: string } | null {
  const text = String(body || "");
  const lines = text.split("\n");
  let title = "";
  let stateId = "";
  for (const line of lines) {
    if (!title && /^📌\s*Chronicle\b/i.test(line)) {
      title = line.replace(/^📌\s*Chronicle\s*/i, "").trim();
      continue;
    }
    if (!stateId && /^line-moment:/i.test(line)) {
      stateId = line.replace(/^line-moment:/i, "").trim();
    }
  }
  if (!stateId) return null;
  return { stateId, title: title || "Moment" };
}

export function chronicleMomentDragPayload(input: ChronicleMomentDrag): string {
  const kind = input.kind === "seal" ? "seal" : input.kind === "moment" ? "moment" : undefined;
  return JSON.stringify({
    projectId: String(input.projectId || "").trim(),
    stateId: String(input.stateId || "").trim(),
    title: String(input.title || "Moment").trim() || "Moment",
    ...(kind ? { kind } : {}),
  });
}

export function parseChronicleMomentDrag(raw: string | null | undefined): ChronicleMomentDrag | null {
  const text = String(raw || "").trim();
  if (!text) return null;
  try {
    const parsed = JSON.parse(text) as Partial<ChronicleMomentDrag>;
    const projectId = String(parsed.projectId || "").trim();
    const stateId = String(parsed.stateId || "").trim();
    if (!projectId || !stateId) return null;
    const kind = parsed.kind === "seal" ? "seal" : parsed.kind === "moment" ? "moment" : undefined;
    return {
      projectId,
      stateId,
      title: String(parsed.title || "Moment").trim() || "Moment",
      ...(kind ? { kind } : {}),
    };
  } catch {
    return null;
  }
}

export function readChronicleMomentDrag(dt: DataTransfer | null): ChronicleMomentDrag | null {
  if (!dt) return null;
  const typed = dt.getData(CHRONICLE_MOMENT_DRAG_TYPE) || dt.getData("text/plain");
  return parseChronicleMomentDrag(typed);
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
  if (t === "vault" || t === "room" || t === "chain" || t === "group") return "vault";
  if (t === "thread" || t === "critique") return "thread";
  if (t === "direct" || t === "dm") return "direct";
  if (t === "lounge") return "lounge";
  if (t === "beta") return "beta";
  return null;
}

/** Auto-post body when a GOS Seal lands (Phase 2: post to vault group chain + Line lane). */
export function vaultSealChainPing(params: {
  actorLabel: string;
  sheetKey: string;
  sealLabel?: string | null;
  laneKey?: string | null;
}): string {
  const who = String(params.actorLabel || "Someone").trim() || "Someone";
  const sheet = String(params.sheetKey || "").trim() || "sheet";
  const note = String(params.sealLabel || "").trim();
  const lane = String(params.laneKey || "").trim();
  const laneBit = lane && lane !== "main" ? ` on ${lane}` : "";
  const noteBit = note ? `: ${note}` : "";
  return `🔒 ${who} sealed ${sheet}${laneBit}${noteBit}`;
}
