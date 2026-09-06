"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Card } from "@/components/ui/Card";
import { formatRelativeTime, formatBytes } from "@/lib/utils/format";
import { GOS_VAULT_COPY } from "@/lib/copy/gos-vault";
import { VaultMembershipIcon } from "@/components/projects/VaultMembershipIcon";
import {
  softDefaultPinIds,
  toggleVaultProfilePin,
  vaultIsPinEligible,
  visibilityLabel,
} from "@/lib/morpho/profile-pins-client";
import type { ProjectWithMeta } from "@/types/project";

interface ProjectCardProps {
  project: ProjectWithMeta;
  /** Decoded pin ids: null = never customized. */
  pinIds?: string[] | null;
  /** All owned vaults (for soft-default seed when never customized). */
  ownedProjects?: ProjectWithMeta[];
  onPinsChange?: (next: string[]) => void;
}

export function ProjectCard({
  project,
  pinIds = null,
  ownedProjects = [],
  onPinsChange,
}: ProjectCardProps) {
  const router = useRouter();
  const [mounted, setMounted] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [pinBusy, setPinBusy] = useState(false);
  const [pinMsg, setPinMsg] = useState<string | null>(null);
  const role = String(project.membership_role || "owner").trim() || "owner";
  const isOwner = role === "owner";
  const isShared = !isOwner;
  const ownerSlug = String(project.owner_slug || "").trim();
  const eligible = vaultIsPinEligible(project);
  const pinned =
    pinIds == null
      ? eligible && softDefaultPinIds(ownedProjects).includes(project.id)
      : pinIds.includes(project.id);

  useEffect(() => {
    setMounted(true);
  }, []);

  const lastActivity = project.last_state_at
    ? mounted
      ? formatRelativeTime(project.last_state_at)
      : "Recently"
    : "No activity yet";
  const stateLabel =
    project.state_count === 0
      ? GOS_VAULT_COPY.cardReadyMeta
      : project.state_count === 1
        ? "1 state"
        : `${project.state_count} states`;

  const handleDelete = useCallback(
    async (e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (
        !confirm(
          `Delete vault “${project.title}”? This cannot be undone. You can create a new vault afterward.`,
        )
      ) {
        return;
      }
      setDeleting(true);
      try {
        const res = await fetch(`/api/projects/${project.id}`, { method: "DELETE" });
        if (res.ok) {
          router.refresh();
          return;
        }
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        window.alert(data.error ?? "Could not delete vault.");
      } finally {
        setDeleting(false);
      }
    },
    [project.id, project.title, router],
  );

  const handlePinToggle = useCallback(
    async (e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (!isOwner || pinBusy) return;
      if (!eligible) {
        setPinMsg("Make public to pin on profile");
        return;
      }
      setPinBusy(true);
      setPinMsg(null);
      try {
        const result = await toggleVaultProfilePin({
          projectId: project.id,
          pin: !pinned,
          eligibleSeedIds: softDefaultPinIds(ownedProjects),
          current: pinIds,
        });
        if (!result.ok) {
          setPinMsg(result.error);
          return;
        }
        onPinsChange?.(result.pinIds);
        setPinMsg(pinned ? "Unpinned from profile" : "Pinned on profile");
      } catch (err) {
        setPinMsg(err instanceof Error ? err.message : "Could not save pins");
      } finally {
        setPinBusy(false);
      }
    },
    [eligible, isOwner, onPinsChange, ownedProjects, pinBusy, pinIds, pinned, project.id],
  );

  return (
    <div className="esi-project-card relative">
      <Link href={`/projects/${project.id}?tab=chronicle`} className="block">
        <Card className="esi-project-card__inner esi-project-card__inner--viewcard hover:border-[var(--esi-accent)]/50 transition">
          <div className="esi-project-card__cover" aria-hidden={!project.cover_preview_url}>
            {project.cover_preview_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={project.cover_preview_url} alt="" />
            ) : (
              <span className="esi-project-card__cover-empty">Seal face</span>
            )}
          </div>
          <div className="flex items-start gap-2 esi-project-card__body">
            <VaultMembershipIcon shared={isShared} className="mt-0.5" />
            <div className="min-w-0 flex-1">
              <h3
                className={`esi-project-card__title truncate font-medium text-[var(--esi-text)] ${
                  isOwner ? "pr-24" : ""
                }`}
              >
                {project.title}
              </h3>
              <p className="esi-project-card__meta mt-1 text-sm text-[var(--esi-text-muted)]">
                Updated {lastActivity} · {stateLabel}
                {isShared && role ? ` · ${role}` : ""}
                {isShared && ownerSlug ? ` · @${ownerSlug}` : ""}
              </p>
              {isOwner ? (
                <p className="esi-project-card__vis mt-1.5 flex flex-wrap items-center gap-1.5 text-xs">
                  <span
                    className={`esi-project-card__chip${
                      project.visibility === "public" ? " is-public" : ""
                    }`}
                  >
                    {visibilityLabel(project.visibility)}
                  </span>
                  {pinned ? (
                    <span className="esi-project-card__chip is-pinned">Pinned</span>
                  ) : null}
                </p>
              ) : null}
              {project.storage_bytes > 0 && (
                <p className="esi-project-card__storage mt-1 text-xs text-[var(--esi-text-muted)]">
                  {formatBytes(project.storage_bytes)}
                </p>
              )}
              {pinMsg ? (
                <p className="esi-project-card__pin-msg mt-1 text-xs text-[var(--esi-text-muted)]">
                  {pinMsg}
                </p>
              ) : null}
            </div>
          </div>
        </Card>
      </Link>
      {isOwner ? (
        <div className="esi-project-card__actions absolute right-3 top-3 flex items-center gap-1.5">
          <button
            type="button"
            className={`esi-project-card__pin${pinned ? " is-on" : ""}${
              !eligible ? " is-disabled" : ""
            }`}
            onClick={(e) => void handlePinToggle(e)}
            disabled={pinBusy || (!eligible && !pinned)}
            title={
              !eligible
                ? "Make public to pin on profile"
                : pinned
                  ? "Unpin from profile"
                  : "Pin on profile"
            }
          >
            {pinBusy ? "…" : pinned ? "Unpin" : "Pin"}
          </button>
          <button
            type="button"
            className="esi-project-card__delete rounded-md border border-[var(--esi-border-subtle)] bg-[var(--esi-surface)] px-2 py-1 text-[11px] font-medium text-[var(--esi-text-muted)] hover:border-[var(--esi-error)]/50 hover:text-[var(--esi-error)] disabled:opacity-50"
            onClick={handleDelete}
            disabled={deleting}
            title="Delete vault"
          >
            {deleting ? "…" : "Delete"}
          </button>
        </div>
      ) : null}
    </div>
  );
}
