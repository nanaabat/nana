"use client";

import { VaultFaceMedia } from "./VaultFaceMedia";
import { useEffect } from "react";
import Link from "next/link";
import { PublicVaultMachineEmbed } from "@/components/feed/PublicVaultMachineEmbed";
import { ForkCreditLine } from "@/components/projects/ForkCreditLine";
import { memberVaultDeskHref } from "@/lib/projects/public-vault-href";
import { vaultversePersonHref } from "@/lib/vaultverse/profile-href";
import type { ForkPackageCredit } from "@/lib/ooo/fork-package";
import type { Visibility } from "@/types/project";

type Props = {
  vaultId: string;
  title: string;
  slug: string;
  description?: string | null;
  visibility: Visibility;
  ownerHandle: string;
  ownerSlug?: string;
  forkParentId?: string | null;
  forkCredit?: ForkPackageCredit | null;
  /** Signed-in viewer is a member (show Open desk). */
  canOpenDesk?: boolean;
  /** Shared Chronicle `?state=` so the machine opens that frame. */
  focusStateId?: string | null;
  /** Vault viewcard: last Seal studio still. */
  coverPreviewUrl?: string | null;
  coverMediaKind?: "image" | "video" | null;
};

/**
 * Public vault details: same Time Machine as desk Chronicle, lighter chrome.
 * No People / Settings / Office Hours.
 */
export function PublicVaultPage({
  vaultId,
  title,
  slug,
  description,
  visibility,
  ownerHandle,
  ownerSlug,
  forkParentId = null,
  forkCredit = null,
  canOpenDesk = false,
  focusStateId = null,
  coverPreviewUrl = null,
  coverMediaKind = null,
}: Props) {
  const handle = ownerHandle.replace(/^@/, "");
  const crumbName = slug || title;
  const visLabel = visibility === "unlisted" ? "Unlisted" : "Public";
  const ownerHref = vaultversePersonHref(handle);

  useEffect(() => {
    if (visibility !== "public" && visibility !== "unlisted") return;
    const k = `esi_public_view_${vaultId}`;
    if (typeof sessionStorage !== "undefined" && sessionStorage.getItem(k)) return;
    void fetch(`/api/public/projects/${encodeURIComponent(vaultId)}/view`, { method: "POST" }).then(
      () => {
        try {
          sessionStorage.setItem(k, "1");
        } catch {
          /* quota / private mode */
        }
      }
    );
  }, [vaultId, visibility]);

  return (
    <div className="esi-public-vault">
      <header className="esi-public-vault__head">
        <nav className="esi-public-vault__crumb" aria-label="Vault location">
          <Link href={ownerHref} className="esi-public-vault__owner">
            @{handle}
          </Link>
          <span className="esi-public-vault__slash">/</span>
          <span className="esi-public-vault__name">{crumbName}</span>
          <span className="esi-public-vault__vis">{visLabel}</span>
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

      {title && title !== crumbName ? (
        <h1 className="esi-public-vault__title">{title}</h1>
      ) : null}

      {description ? <p className="esi-public-vault__desc">{description}</p> : null}

      {coverPreviewUrl ? (
        <div className="esi-public-vault__viewcard">
          <VaultFaceMedia src={coverPreviewUrl} kind={coverMediaKind} />
          
        </div>
      ) : null}

      <ForkCreditLine credit={forkCredit} forkParentId={forkParentId} />

      <p className="esi-public-vault__lede">
        Scrub Seals and moments. Download exact tip when ready. Same Time Machine as vault desk.
      </p>

      <div className="esi-public-vault__machine">
        <PublicVaultMachineEmbed
          projectId={vaultId}
          projectTitle={title}
          focusStateId={focusStateId}
        />
      </div>

      <p className="esi-public-vault__foot">
        <Link href={ownerHref}>Back to @{handle}</Link>
        {ownerSlug && ownerSlug !== handle ? (
          <>
            {" · "}
            <span className="esi-public-vault__muted">{ownerSlug}</span>
          </>
        ) : null}
      </p>
    </div>
  );
}

