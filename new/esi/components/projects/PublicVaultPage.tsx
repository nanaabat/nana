"use client";

import Link from "next/link";
import { PublicVaultMachineEmbed } from "@/components/feed/PublicVaultMachineEmbed";
import { ForkCreditLine } from "@/components/projects/ForkCreditLine";
import { memberVaultDeskHref } from "@/lib/projects/public-vault-href";
import type { ForkPackageCredit } from "@/lib/ooo/fork-package";

type Props = {
  vaultId: string;
  title: string;
  description?: string | null;
  ownerHandle: string;
  ownerSlug?: string;
  forkParentId?: string | null;
  forkCredit?: ForkPackageCredit | null;
  /** Signed-in viewer is a member (show Open desk). */
  canOpenDesk?: boolean;
};

/**
 * Public vault details: same Time Machine as desk Chronicle, lighter chrome.
 * No People / Settings / Office Hours.
 */
export function PublicVaultPage({
  vaultId,
  title,
  description,
  ownerHandle,
  ownerSlug,
  forkParentId = null,
  forkCredit = null,
  canOpenDesk = false,
}: Props) {
  const handle = ownerHandle.replace(/^@/, "");
  const crumbOwner = ownerSlug || handle;

  return (
    <div className="esi-public-vault">
      <header className="esi-public-vault__head">
        <nav className="esi-public-vault__crumb" aria-label="Vault location">
          <Link href={`/u/${encodeURIComponent(handle)}`} className="esi-public-vault__owner">
            @{handle}
          </Link>
          <span className="esi-public-vault__slash">/</span>
          <span className="esi-public-vault__name">{title}</span>
          <span className="esi-public-vault__vis">Public</span>
        </nav>
        <div className="esi-public-vault__actions">
          <Link href={`/studio?vault=${encodeURIComponent(vaultId)}`} className="esi-public-vault__btn">
            Open in Studio
          </Link>
          {canOpenDesk ? (
            <Link href={memberVaultDeskHref(vaultId)} className="esi-public-vault__btn esi-public-vault__btn--primary">
              Open vault desk
            </Link>
          ) : null}
        </div>
      </header>

      {description ? <p className="esi-public-vault__desc">{description}</p> : null}

      <ForkCreditLine credit={forkCredit} forkParentId={forkParentId} />

      <p className="esi-public-vault__lede">
        Scrub process, download exact tip when available. Same Time Machine as vault details.
      </p>

      <div className="esi-public-vault__machine">
        <PublicVaultMachineEmbed projectId={vaultId} projectTitle={title} />
      </div>

      <p className="esi-public-vault__foot">
        <Link href={`/u/${encodeURIComponent(handle)}`}>Back to @{handle}</Link>
        {crumbOwner !== handle ? (
          <>
            {" · "}
            <span className="esi-public-vault__muted">{crumbOwner}</span>
          </>
        ) : null}
      </p>
    </div>
  );
}
