import { listPinnedChainIds } from "@/lib/db/chain-pins";
import { listDmThreadsForUser, type EsiDmThreadSummary } from "@/lib/db/esi-dms";
import { listGroupChainSummariesForUser, type GroupChainSummary } from "@/lib/db/group-chains";
import {
  listBetaChainSummariesForUser,
  listLoungeChainSummariesForUser,
  type ProductChainSummary,
  userEmailForId,
} from "@/lib/db/line-product-chains";
import { listVaultChainSummariesForUser, type VaultChainSummary } from "@/lib/db/vault-chat";
import {
  classifyChainFolder,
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

/** Direct Lines, vault chains, groups, lounge, and beta. Newest activity first. */
export async function listLineChainsForUser(userId: string): Promise<LineChainSummary[]> {
  const email = await userEmailForId(userId).catch(() => null);
  const pinned = await listPinnedChainIds(userId).catch(() => new Set<string>());
  const [dms, vaults, groups, lounges, betas] = await Promise.all([
    listDmThreadsForUser(userId).catch(() => [] as EsiDmThreadSummary[]),
    listVaultChainSummariesForUser(userId).catch(() => [] as VaultChainSummary[]),
    listGroupChainSummariesForUser(userId, pinned).catch(() => [] as GroupChainSummary[]),
    listLoungeChainSummariesForUser(userId, email, pinned).catch(() => [] as ProductChainSummary[]),
    listBetaChainSummariesForUser(userId, email, pinned).catch(() => [] as ProductChainSummary[]),
  ]);
  const rows: LineChainSummary[] = [
    ...vaults.map((row) => withVaultFolder(row, pinned)),
    ...dms.map((row) => withDirectFolder(row, pinned)),
    ...groups.map(withGroupFolder),
    ...lounges.map(withProductFolder),
    ...betas.map(withProductFolder),
  ];
  return rows.sort((a, b) => sortStamp(b) - sortStamp(a));
}
