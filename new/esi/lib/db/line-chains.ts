import { listPinnedChainIds } from "@/lib/db/chain-pins";
import { listDmThreadsForUser, type EsiDmThreadSummary } from "@/lib/db/esi-dms";
import { listGroupChainSummariesForUser, type GroupChainSummary } from "@/lib/db/group-chains";
import {
  listLoungeChainSummariesForUser,
  type ProductChainSummary,
  userEmailForId,
} from "@/lib/db/line-product-chains";
import { listDoudsChainSummariesForUser, type DoudsChainSummary } from "@/lib/db/douds-lounge";
import { listTeamChainSummariesForUser, type TeamChainSummary } from "@/lib/db/line-team-chains";
import { listStudioChainSummariesForUser, type StudioChainSummary } from "@/lib/db/customer-team-lines";
import { listVaultChainSummariesForUser, type VaultChainSummary } from "@/lib/db/vault-chat";
import {
  classifyChainFolder,
  isChainInboxFolder,
  type ChainInboxFolder,
  type ChainKind,
  type ChainMemberStatus,
} from "@/lib/projects/line-inbox";

export type LineChainSummary = {
  id: string;
  kind: ChainKind;
  folder: ChainInboxFolder;
  memberStatus: ChainMemberStatus;
  isCreator: boolean;
  pinnedToPrimary: boolean;
  projectId?: string;
  memberCount?: number;
  peerUserId?: string;
  peerHandle: string;
  peerDisplayName: string;
  peerAvatarUrl?: string;
  updatedAt: string;
  lastBody?: string;
  lastAt?: string;
  lastSenderId?: string;
};

function sortStamp(row: LineChainSummary): number {
  return Date.parse(row.lastAt || row.updatedAt) || 0;
}

function withVaultFolder(row: VaultChainSummary, pinned: Set<string>): LineChainSummary {
  const pinnedToPrimary = pinned.has(row.id);
  return {
    ...row,
    kind: "vault",
    memberStatus: "accepted",
    isCreator: false,
    pinnedToPrimary,
    folder: classifyChainFolder({
      kind: "vault",
      memberStatus: "accepted",
      pinnedToPrimary,
    }),
  };
}

function withDirectFolder(row: EsiDmThreadSummary, pinned: Set<string>): LineChainSummary {
  const pinnedToPrimary = pinned.has(row.id);
  return {
    ...row,
    kind: "direct",
    pinnedToPrimary,
    folder: classifyChainFolder({
      kind: "direct",
      memberStatus: row.memberStatus,
      pinnedToPrimary,
      isCreator: row.isCreator,
    }),
  };
}

function withProductFolder(row: ProductChainSummary): LineChainSummary {
  return { ...row };
}

function withGroupFolder(row: GroupChainSummary): LineChainSummary {
  return { ...row };
}

function withTeamFolder(row: TeamChainSummary): LineChainSummary {
  return { ...row };
}

function withStudioFolder(row: StudioChainSummary): LineChainSummary {
  return { ...row };
}

function withDoudsFolder(row: DoudsChainSummary): LineChainSummary {
  return { ...row };
}

export type ListLineChainsOpts = {
  /** Server-side folder isolation (Instagram-style). Omit to return all for refresh. */
  folder?: ChainInboxFolder | null;
};

/** Direct Lines, vault, groups, lounge, Douds Lounge, and capability-gated Team Line. */
export async function listLineChainsForUser(
  userId: string,
  opts?: ListLineChainsOpts,
): Promise<LineChainSummary[]> {
  const email = await userEmailForId(userId).catch(() => null);
  const pinned = await listPinnedChainIds(userId).catch(() => new Set<string>());
  const folder = opts?.folder && isChainInboxFolder(opts.folder) ? opts.folder : null;

  const needVault = !folder || folder === "vault" || folder === "primary";
  const needLounge = !folder || folder === "lounge" || folder === "primary";
  const needDouds = !folder || folder === "douds" || folder === "primary";
  const needTeam = !folder || folder === "team";
  const needDirect = !folder || folder === "primary" || folder === "requests";
  const needGroups =
    !folder || folder === "primary" || folder === "general" || folder === "requests";

  const [dms, vaults, groups, lounges, douds, teams, studios] = await Promise.all([
    needDirect ? listDmThreadsForUser(userId).catch(() => [] as EsiDmThreadSummary[]) : Promise.resolve([]),
    needVault
      ? listVaultChainSummariesForUser(userId).catch(() => [] as VaultChainSummary[])
      : Promise.resolve([]),
    needGroups
      ? listGroupChainSummariesForUser(userId, pinned).catch(() => [] as GroupChainSummary[])
      : Promise.resolve([]),
    needLounge
      ? listLoungeChainSummariesForUser(userId, email, pinned).catch(() => [] as ProductChainSummary[])
      : Promise.resolve([]),
    needDouds
      ? listDoudsChainSummariesForUser(userId, email, pinned).catch(() => [] as DoudsChainSummary[])
      : Promise.resolve([]),
    needTeam
      ? listTeamChainSummariesForUser(userId, email).catch(() => [] as TeamChainSummary[])
      : Promise.resolve([]),
    needTeam
      ? listStudioChainSummariesForUser(userId).catch(() => [] as StudioChainSummary[])
      : Promise.resolve([]),
  ]);

  let rows: LineChainSummary[] = [
    ...vaults.map((row) => withVaultFolder(row, pinned)),
    ...dms.map((row) => withDirectFolder(row, pinned)),
    ...groups.map(withGroupFolder),
    ...lounges.map(withProductFolder),
    ...douds.map(withDoudsFolder),
    ...teams.map(withTeamFolder),
    ...studios.map(withStudioFolder),
  ];

  if (folder) {
    rows = rows.filter((row) => row.folder === folder);
  }

  return rows.sort((a, b) => sortStamp(b) - sortStamp(a));
}

/** True when the user may pin this thread id (accepted participant or gated product room). */
export async function userCanPinChainThread(
  userId: string,
  threadId: string,
): Promise<boolean> {
  const rows = await listLineChainsForUser(userId);
  const hit = rows.find((r) => r.id === threadId);
  if (!hit) return false;
  if (hit.folder === "requests") return false;
  return hit.memberStatus === "accepted";
}
