/**
 * Chains inbox folders and chain kinds.
 * Physical stores stay separate (DM / vault / group / lounge / douds / team).
 * Folders are server-filtered so vault never mixes into Primary lastBody payloads.
 *
 * Line is not Slack and not WhatsApp. Slack taught topic rooms and unread by room.
 * WhatsApp taught a conversation list (name, last Line, time) and one open chat.
 * Guards:
 * - Personal DMs stay in Primary. Lounge, Douds, and Team never collapse into that list.
 * - Lounge is beta-gated. Douds Lounge is Doud Campus (staff and admin see every room).
 * - Team folder holds ESI admin channels (admin_console) and a customer team's
 *   sublines (active seat). Doud Campus never opens the admin channels.
 *   UI must hide a folder when the API says no access.
 * - Product rooms are seeded. Users compose in Primary / General only.
 * - Switching folders closes the open chat so rooms cannot bleed.
 *
 * Folders:
 * - Primary: accepted 1:1 and creator groups (or pinned)
 * - General: accepted group invites (until pinned)
 * - Vault: vault project chains only
 * - Lounge: Beta Lounge + beta program rooms
 * - Douds: campus room (photos welcome) and one room per campus group
 * - Hidden requests: pending / hidden inbound
 * - Team: Admin Team Line (capability-gated, never Douds)
 */

export const CHAIN_KINDS = ["direct", "vault", "group", "lounge", "beta", "douds", "team", "studio"] as const;
export type ChainKind = (typeof CHAIN_KINDS)[number];

export const CHAIN_INBOX_FOLDERS = [
  "primary",
  "general",
  "vault",
  "lounge",
  "douds",
  "requests",
  "team",
] as const;
export type ChainInboxFolder = (typeof CHAIN_INBOX_FOLDERS)[number];

export const CHAIN_MEMBER_STATUSES = ["accepted", "pending", "hidden"] as const;
export type ChainMemberStatus = (typeof CHAIN_MEMBER_STATUSES)[number];

export const GROUP_CHAIN_THREAD_PREFIX = "group:";
export const LOUNGE_CHAIN_THREAD_ID = "lounge:general";
export const BETA_CHAIN_THREAD_ID = "beta:program";
export const TEAM_CHAIN_THREAD_ID = "team:line";
export const LOUNGE_CHAIN_PREFIX = "lounge:";
export const TEAM_CHAIN_PREFIX = "team:";
export const STUDIO_CHAIN_PREFIX = "studio:";

/** Lounge feed kinds mirrored as Chains rooms (Slack #channels → chains). */
export const LOUNGE_CHAIN_KINDS = ["general", "bug", "access", "howto", "announcements"] as const;
export type LoungeChainKind = (typeof LOUNGE_CHAIN_KINDS)[number];

export function loungeChainThreadId(kind: LoungeChainKind | string): string {
  const k = String(kind || "").trim().toLowerCase();
  if (k === "announcements" || k === "program") return "lounge:announcements";
  if ((LOUNGE_CHAIN_KINDS as readonly string[]).includes(k)) return `${LOUNGE_CHAIN_PREFIX}${k}`;
  return LOUNGE_CHAIN_THREAD_ID;
}

export function parseLoungeChainThreadId(id: string | null | undefined): LoungeChainKind | null {
  const raw = String(id || "").trim();
  if (raw === BETA_CHAIN_THREAD_ID) return "announcements";
  if (!raw.startsWith(LOUNGE_CHAIN_PREFIX)) return null;
  const kind = raw.slice(LOUNGE_CHAIN_PREFIX.length).trim().toLowerCase();
  if (kind === "program") return "announcements";
  if ((LOUNGE_CHAIN_KINDS as readonly string[]).includes(kind)) {
    return kind as LoungeChainKind;
  }
  return null;
}

export function teamChainThreadId(channelId: string): string {
  const id = String(channelId || "").trim().toLowerCase();
  if (!id || id === "line") return TEAM_CHAIN_THREAD_ID;
  return `${TEAM_CHAIN_PREFIX}${id}`;
}

export function studioChainThreadId(lineId: string): string {
  const id = String(lineId || "").trim();
  if (!id) return "";
  return `${STUDIO_CHAIN_PREFIX}${id}`;
}

export function parseStudioChainThreadId(id: string | null | undefined): string | null {
  const raw = String(id || "").trim();
  if (!raw.startsWith(STUDIO_CHAIN_PREFIX)) return null;
  const lineId = raw.slice(STUDIO_CHAIN_PREFIX.length).trim();
  return /^[0-9a-f-]{36}$/i.test(lineId) ? lineId : null;
}

export function parseTeamChainThreadId(id: string | null | undefined): string | null {
  const raw = String(id || "").trim();
  if (raw === TEAM_CHAIN_THREAD_ID) return "general";
  if (!raw.startsWith(TEAM_CHAIN_PREFIX)) return null;
  const channel = raw.slice(TEAM_CHAIN_PREFIX.length).trim().toLowerCase();
  return channel || null;
}

export function isChainKind(value: unknown): value is ChainKind {
  return typeof value === "string" && (CHAIN_KINDS as readonly string[]).includes(value);
}

export function isChainInboxFolder(value: unknown): value is ChainInboxFolder {
  return typeof value === "string" && (CHAIN_INBOX_FOLDERS as readonly string[]).includes(value);
}

export function isChainMemberStatus(value: unknown): value is ChainMemberStatus {
  return typeof value === "string" && (CHAIN_MEMBER_STATUSES as readonly string[]).includes(value);
}

export function chainKindLabel(kind: ChainKind): string {
  switch (kind) {
    case "vault":
      return "Vault chain";
    case "direct":
      return "Direct chain";
    case "group":
      return "Group chain";
    case "lounge":
      return "Lounge chain";
    case "beta":
      return "Beta chain";
    case "douds":
      return "Douds chain";
    case "team":
    case "studio":
      return "Team Line";
    default:
      return "Chain";
  }
}

export function chainKindBadge(kind: ChainKind): string | null {
  switch (kind) {
    case "vault":
      return "Vault";
    case "group":
      return "Group";
    case "lounge":
      return "Lounge";
    case "beta":
      return "Beta";
    case "douds":
      return "Douds";
    case "team":
    case "studio":
      return "Team";
    default:
      return null;
  }
}

export function chainInboxFolderLabel(folder: ChainInboxFolder): string {
  switch (folder) {
    case "primary":
      return "Primary";
    case "general":
      return "General";
    case "vault":
      return "Vault";
    case "lounge":
      return "Lounge";
    case "douds":
      return "Douds";
    case "requests":
      return "Hidden requests";
    case "team":
      return "Team Line";
    default:
      return "Chains";
  }
}

export type ClassifyChainFolderInput = {
  kind: ChainKind;
  memberStatus: ChainMemberStatus;
  pinnedToPrimary?: boolean;
  isCreator?: boolean;
};

/**
 * Strict folder isolation: vault / lounge / team never collapse into General.
 * Pinning can lift a room into Primary without moving its underlying store.
 */
export function classifyChainFolder(input: ClassifyChainFolderInput): ChainInboxFolder {
  if (input.memberStatus === "pending" || input.memberStatus === "hidden") {
    return "requests";
  }
  if (input.pinnedToPrimary) return "primary";
  if (input.kind === "vault") return "vault";
  if (input.kind === "lounge" || input.kind === "beta") return "lounge";
  if (input.kind === "douds") return "douds";
  if (input.kind === "team" || input.kind === "studio") return "team";
  if (input.kind === "group" && !input.isCreator) return "general";
  return "primary";
}

export function groupChainThreadId(chainId: string): string {
  const id = String(chainId || "").trim();
  if (!id) return "";
  if (id.startsWith(GROUP_CHAIN_THREAD_PREFIX)) return id;
  return `${GROUP_CHAIN_THREAD_PREFIX}${id}`;
}

export function parseGroupChainThreadId(id: string | null | undefined): string | null {
  const raw = String(id || "").trim();
  if (!raw.startsWith(GROUP_CHAIN_THREAD_PREFIX)) return null;
  const chainId = raw.slice(GROUP_CHAIN_THREAD_PREFIX.length).trim();
  return chainId || null;
}

export function chainKindFromThreadId(id: string | null | undefined): ChainKind | null {
  const raw = String(id || "").trim();
  if (!raw) return null;
  if (raw.startsWith("vault:")) return "vault";
  if (raw.startsWith(GROUP_CHAIN_THREAD_PREFIX)) return "group";
  if (raw === BETA_CHAIN_THREAD_ID) return "beta";
  if (parseLoungeChainThreadId(raw)) return "lounge";
  if (raw.startsWith("douds:")) return "douds";
  if (raw.startsWith(STUDIO_CHAIN_PREFIX)) return "studio";
  if (raw === TEAM_CHAIN_THREAD_ID || raw.startsWith(TEAM_CHAIN_PREFIX)) return "team";
  if (/^[0-9a-f-]{36}$/i.test(raw)) return "direct";
  return null;
}

export function loungeChannelForChainId(id: string | null | undefined): LoungeChainKind | null {
  return parseLoungeChainThreadId(id);
}

function truthyFlag(value: string | null): boolean {
  const v = String(value || "").trim().toLowerCase();
  return v === "1" || v === "true" || v === "yes";
}

/**
 * Deep-link parser for Line → Chains.
 * Canonical: ?surface=inbox&folder=lounge&thread=lounge:bug
 * Legacy: ?lounge=1 / ?beta=1 / ?team=1
 */
export function parseChainInboxSearch(
  raw: URLSearchParams | string | null | undefined,
): { folder: ChainInboxFolder | null; threadId: string | null } {
  const params =
    raw instanceof URLSearchParams
      ? raw
      : new URLSearchParams(String(raw || "").replace(/^\?/, ""));
  const threadRaw = (params.get("thread") ?? "").trim();
  const threadId = threadRaw || null;

  const folderRaw = (params.get("folder") ?? "").trim();
  if (isChainInboxFolder(folderRaw)) {
    return { folder: folderRaw, threadId };
  }
  if (truthyFlag(params.get("lounge")) || truthyFlag(params.get("beta"))) {
    return {
      folder: "lounge",
      threadId: threadId || (truthyFlag(params.get("beta")) ? BETA_CHAIN_THREAD_ID : null),
    };
  }
  if (truthyFlag(params.get("team"))) {
    return { folder: "team", threadId };
  }
  if ((params.get("vault") ?? "").trim()) {
    return { folder: "vault", threadId };
  }
  const groupId = (params.get("group") ?? "").trim();
  if (groupId) {
    return { folder: "general", threadId: threadId || groupChainThreadId(groupId) };
  }
  if (threadId) {
    const kind = chainKindFromThreadId(threadId);
    if (kind === "lounge" || kind === "beta") return { folder: "lounge", threadId };
    if (kind === "douds") return { folder: "douds", threadId };
    if (kind === "team" || kind === "studio") return { folder: "team", threadId };
    if (kind === "vault") return { folder: "vault", threadId };
    if (kind === "group") return { folder: "general", threadId };
  }
  return { folder: null, threadId };
}

/** Users start people/group Lines. Product rooms (lounge, team, vault) are seeded. */
export function canComposeInChainFolder(folder: ChainInboxFolder): boolean {
  return folder === "primary" || folder === "general";
}

export function folderForChainThreadId(id: string | null | undefined): ChainInboxFolder | null {
  const kind = chainKindFromThreadId(id);
  if (!kind) return null;
  if (kind === "lounge" || kind === "beta") return "lounge";
  if (kind === "douds") return "douds";
  if (kind === "team" || kind === "studio") return "team";
  if (kind === "vault") return "vault";
  if (kind === "group") return "general";
  return "primary";
}

export function chainRequestAlertCopy(): string {
  return "sent a chain request";
}

export function chainPrimaryAlertCopy(): string {
  return "sent you a Line";
}

export function chainVaultAlertCopy(): string {
  return "wrote on a vault chain you share";
}

export function chainGroupAlertCopy(): string {
  return "wrote in a group chain";
}

export function chainLoungeAlertCopy(): string {
  return "wrote in Lounge Line";
}

export function chainBetaAlertCopy(): string {
  return "wrote in the beta chain";
}

export function acceptMovesToFolder(kind: ChainKind, isCreator: boolean): ChainInboxFolder {
  return classifyChainFolder({ kind, memberStatus: "accepted", isCreator });
}
