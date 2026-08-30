/**
 * Chains inbox folders and chain kinds.
 * Primary = accepted 1:1 and creator groups.
 * General = vault / lounge / beta rooms and accepted group invites (until pinned).
 * Requests = inbound DMs and group invites you have not accepted (Hidden requests).
 */

export const CHAIN_KINDS = ["direct", "vault", "group", "lounge", "beta"] as const;
export type ChainKind = (typeof CHAIN_KINDS)[number];

export const CHAIN_INBOX_FOLDERS = ["primary", "general", "requests"] as const;
export type ChainInboxFolder = (typeof CHAIN_INBOX_FOLDERS)[number];

export const CHAIN_MEMBER_STATUSES = ["accepted", "pending", "hidden"] as const;
export type ChainMemberStatus = (typeof CHAIN_MEMBER_STATUSES)[number];

export const GROUP_CHAIN_THREAD_PREFIX = "group:";
export const LOUNGE_CHAIN_THREAD_ID = "lounge:general";
export const BETA_CHAIN_THREAD_ID = "beta:program";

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
    case "requests":
      return "Hidden requests";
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

export function classifyChainFolder(input: ClassifyChainFolderInput): ChainInboxFolder {
  if (input.memberStatus === "pending" || input.memberStatus === "hidden") {
    return "requests";
  }
  if (input.pinnedToPrimary) return "primary";
  if (input.kind === "vault" || input.kind === "lounge" || input.kind === "beta") {
    return "general";
  }
  if (input.kind === "group" && !input.isCreator) {
    return "general";
  }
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
  if (raw === LOUNGE_CHAIN_THREAD_ID) return "lounge";
  if (raw === BETA_CHAIN_THREAD_ID) return "beta";
  if (/^[0-9a-f-]{36}$/i.test(raw)) return "direct";
  return null;
}

export function loungeChannelForChainId(id: string | null | undefined): "general" | "announcements" | null {
  const raw = String(id || "").trim();
  if (raw === LOUNGE_CHAIN_THREAD_ID) return "general";
  if (raw === BETA_CHAIN_THREAD_ID) return "announcements";
  return null;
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
  return "wrote in Beta Lounge";
}

export function chainBetaAlertCopy(): string {
  return "wrote in the beta chain";
}

export function acceptMovesToFolder(kind: ChainKind, isCreator: boolean): ChainInboxFolder {
  return classifyChainFolder({ kind, memberStatus: "accepted", isCreator });
}
