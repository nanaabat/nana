import { listDmThreadsForUser, type EsiDmThreadSummary } from "@/lib/db/esi-dms";
import { listVaultChainSummariesForUser, type VaultChainSummary } from "@/lib/db/vault-chat";

export type DirectChainSummary = EsiDmThreadSummary & { kind: "direct" };

export type LineChainSummary = DirectChainSummary | VaultChainSummary;

function sortStamp(row: LineChainSummary): number {
  return Date.parse(row.lastAt || row.updatedAt) || 0;
}

/** Direct Lines plus vault group chains, newest activity first. */
export async function listLineChainsForUser(userId: string): Promise<LineChainSummary[]> {
  const [dms, vaults] = await Promise.all([
    listDmThreadsForUser(userId).catch(() => [] as EsiDmThreadSummary[]),
    listVaultChainSummariesForUser(userId).catch(() => [] as VaultChainSummary[]),
  ]);
  const direct: DirectChainSummary[] = dms.map((row) => ({ ...row, kind: "direct" as const }));
  return [...vaults, ...direct].sort((a, b) => sortStamp(b) - sortStamp(a));
}
