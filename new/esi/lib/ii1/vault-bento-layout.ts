/** Mine Vault bento: views + engagement pick tile size on a 3-column scaffold. */

import { assignBentoSizesByScore, type Ii1PostBentoSize } from "@/lib/ii1/post-bento-layout";

export type Ii1VaultBentoSize = Ii1PostBentoSize;

export type Ii1VaultBentoEngagement = {
  id: string;
  views?: number;
  likes?: number;
  comments?: number;
  forks?: number;
  saves?: number;
};

function count(n: unknown): number {
  const v = Math.floor(Number(n ?? 0));
  return Number.isFinite(v) && v > 0 ? v : 0;
}

/** Views plus likes, comments, forks, and saves. Deterministic; no shuffle. */
export function vaultBentoScore(item: Omit<Ii1VaultBentoEngagement, "id">): number {
  return (
    count(item.views) +
    count(item.likes) +
    count(item.comments) +
    count(item.forks) +
    count(item.saves)
  );
}

export function assignVaultBentoSizes(items: readonly Ii1VaultBentoEngagement[]): Ii1VaultBentoSize[] {
  return assignBentoSizesByScore(items.map((item) => ({ id: item.id, score: vaultBentoScore(item) })));
}

export function vaultBentoCellClass(size: Ii1VaultBentoSize): string {
  return size === "sm" ? "ii1-vault-still ii1-vault-still--sm" : `ii1-vault-still ii1-vault-still--${size}`;
}
