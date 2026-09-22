"use client";

import { VaultFaceMedia } from "./VaultFaceMedia";
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { PublicVaultMachineEmbed } from "@/components/feed/PublicVaultMachineEmbed";
import { ForkCreditLine } from "@/components/projects/ForkCreditLine";
import { VaultVisibilityControl } from "@/components/projects/VaultVisibilityControl";
import {
  VaultOverflowMenu,
  type VaultOverflowItem,
} from "@/components/projects/VaultOverflowMenu";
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
  /** Signed-in viewer owns this vault (visibility + delete). */
  isOwner?: boolean;
  /** Shared Chronicle `?state=` so the machine opens that frame. */
  focusStateId?: string | null;
  /** Vault viewcard: last Seal studio still. */
  coverPreviewUrl?: string | null;
  coverMediaKind?: "image" | "video" | null;
};

/**
 * Public vault details: Moments + Seals first.
 * Owners get the same visibility + ··· Delete chrome as desk.
 */
export function PublicVaultPage({
  vaultId,
  title,
  slug,
  description,
  visibility: initialVisibility,
  ownerHandle,
  ownerSlug,
  forkParentId = null,
  forkCredit = null,
  canOpenDesk = false,
  isOwner = false,
  focusStateId = null,
  coverPreviewUrl = null,
  coverMediaKind = null,
}: Props) {
  const router = useRouter();
  const handle = ownerHandle.replace(/^@/, "");
  const crumbName = slug || title;
  const ownerHref = vaultversePersonHref(handle);
  const [visibility, setVisibility] = useState<Visibility>(initialVisibility);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    setVisibility(initialVisibility);
  }, [initialVisibility]);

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

  const handleDelete = useCallback(async () => {
    if (!isOwner || deleting) return;
    if (!confirm("Delete this vault? You can create a new one afterward.")) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/projects/${vaultId}`, { method: "DELETE" });
      if (res.ok) {
        router.push("/projects");
        return;
      }
    } catch {
      /* ignore */
    } finally {
      setDeleting(false);
    }
  }, [isOwner, deleting, vaultId, router]);

  const overflowItems: VaultOverflowItem[] = useMemo(() => {
    const items: VaultOverflowItem[] = [
      {
        kind: "link",
        id: "studio",
        label: "Open in Studio",
        href: `/studio?vault=${encodeURIComponent(vaultId)}`,
      },
    ];
    if (canOpenDesk) {
      items.push({
        kind: "link",
        id: "desk",
        label: "Open vault desk",
        href: memberVaultDeskHref(vaultId),
      });
    }
    items.push({
      kind: "link",
      id: "profile",
      label: `View @${handle}`,
      href: ownerHref,
    });
    if (isOwner) {
      items.push({ kind: "sep", id: "sep-danger" });
      items.push({
        kind: "button",
        id: "delete",
        label: deleting ? "Deleting…" : "Delete vault",
        danger: true,
        disabled: deleting,
        onClick: () => void handleDelete(),
      });
    }
    return items;
  }, [vaultId, canOpenDesk, isOwner, deleting, handleDelete, handle, ownerHref]);

  return (
    <div className="esi-vault-details esi-vault-details--public">
      <header className="esi-vault-details__top">
        <div className="esi-vault-details__identity">
          <Link href={ownerHref} className="esi-vault-details__back" aria-label={`Back to @${handle}`}>
            ←
          </Link>
          <div className="esi-vault-details__titles">
            <p className="esi-vault-details__owner">
              <Link href={ownerHref}>@{handle}</Link>
            </p>
            <h1 className="esi-vault-details__name">{title || crumbName}</h1>
          </div>
        </div>

        <div className="esi-vault-details__actions">
          {isOwner ? (
            <VaultVisibilityControl
              projectId={vaultId}
              visibility={visibility}
              onUpdated={(next) => {
                setVisibility(next);
                if (next === "private") {
                  router.push(memberVaultDeskHref(vaultId));
                }
              }}
            />
          ) : (
            <span className={`esi-vault-details__badge esi-vault-details__badge--${visibility}`}>
              {visibility === "unlisted" ? "Unlisted" : "Public"}
            </span>
          )}
          <Link
            href={`/studio?vault=${encodeURIComponent(vaultId)}`}
            className="esi-vault-details__studio"
          >
            Studio
          </Link>
          <VaultOverflowMenu items={overflowItems} />
        </div>
      </header>

      {description ? <p className="esi-vault-details__desc">{description}</p> : null}

      <ForkCreditLine credit={forkCredit} forkParentId={forkParentId} />

      {coverPreviewUrl ? (
        <div className="esi-public-vault__viewcard">
          <VaultFaceMedia src={coverPreviewUrl} kind={coverMediaKind} />
        </div>
      ) : null}

      <div className="esi-vault-details__body">
        <div className="esi-public-vault__machine esi-vault-stage">
          <PublicVaultMachineEmbed
            projectId={vaultId}
            projectTitle={title}
            focusStateId={focusStateId}
          />
        </div>
      </div>

      <p className="esi-vault-details__foot">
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
