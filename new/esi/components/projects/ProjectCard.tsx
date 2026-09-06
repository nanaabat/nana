"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { formatRelativeTime } from "@/lib/utils/format";
import { GOS_VAULT_COPY } from "@/lib/copy/gos-vault";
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
  /** Local cover update after manual still upload. */
  onCoverChange?: (projectId: string, coverPreviewUrl: string) => void;
}

/** Irregular pin heights (Pinterest-style), stable per vault id. */
function pinHeightClass(projectId: string): string {
  let h = 0;
  for (let i = 0; i < projectId.length; i++) h = (h + projectId.charCodeAt(i) * (i + 1)) % 4;
  return `esi-vault-pin--h${h + 1}`;
}

export function ProjectCard({
  project,
  pinIds = null,
  ownedProjects = [],
  onPinsChange,
  onCoverChange,
}: ProjectCardProps) {
  const router = useRouter();
  const fileInputId = useId();
  const fileRef = useRef<HTMLInputElement>(null);
  const [mounted, setMounted] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [pinBusy, setPinBusy] = useState(false);
  const [stillBusy, setStillBusy] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [coverUrl, setCoverUrl] = useState(project.cover_preview_url ?? null);
  const [msg, setMsg] = useState<string | null>(null);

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

  useEffect(() => {
    setCoverUrl(project.cover_preview_url ?? null);
  }, [project.cover_preview_url]);

  useEffect(() => {
    if (!menuOpen) return;
    const onDoc = (e: MouseEvent) => {
      const t = e.target as HTMLElement | null;
      if (t?.closest?.(`[data-vault-pin-menu="${project.id}"]`)) return;
      setMenuOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [menuOpen, project.id]);

  const lastActivity = project.last_state_at
    ? mounted
      ? formatRelativeTime(project.last_state_at)
      : "Recently"
    : "No activity yet";
  const stateLabel =
    project.state_count === 0
      ? GOS_VAULT_COPY.cardReadyMeta
      : project.state_count === 1
        ? "1 Seal"
        : `${project.state_count} Seals`;

  const handleDelete = useCallback(
    async (e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setMenuOpen(false);
      if (
        !confirm(
          `Delete vault "${project.title}"? This cannot be undone. You can create a new vault afterward.`,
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
        setMsg("Make public to pin on profile");
        return;
      }
      setPinBusy(true);
      setMsg(null);
      try {
        const result = await toggleVaultProfilePin({
          projectId: project.id,
          pin: !pinned,
          eligibleSeedIds: softDefaultPinIds(ownedProjects),
          current: pinIds,
        });
        if (!result.ok) {
          setMsg(result.error);
          return;
        }
        onPinsChange?.(result.pinIds);
        setMsg(pinned ? "Unpinned" : "Pinned");
        setMenuOpen(false);
      } catch (err) {
        setMsg(err instanceof Error ? err.message : "Could not save pins");
      } finally {
        setPinBusy(false);
      }
    },
    [eligible, isOwner, onPinsChange, ownedProjects, pinBusy, pinIds, pinned, project.id],
  );

  const openStillPicker = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setMenuOpen(false);
      fileRef.current?.click();
    },
    [],
  );

  const onStillSelected = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = "";
      if (!file || !isOwner) return;
      setStillBusy(true);
      setMsg(null);
      try {
        const body = new FormData();
        body.set("still_file", file);
        const res = await fetch(`/api/projects/${encodeURIComponent(project.id)}/viewcard`, {
          method: "POST",
          body,
          credentials: "include",
        });
        const data = (await res.json().catch(() => ({}))) as {
          error?: string;
          cover_preview_url?: string;
        };
        if (!res.ok) {
          setMsg(data.error || "Could not add still");
          return;
        }
        const url = String(data.cover_preview_url || "").trim();
        if (url) {
          const bust = `${url}${url.includes("?") ? "&" : "?"}v=${Date.now()}`;
          setCoverUrl(bust);
          onCoverChange?.(project.id, bust);
        }
        setMsg("Still added");
      } catch (err) {
        setMsg(err instanceof Error ? err.message : "Could not add still");
      } finally {
        setStillBusy(false);
      }
    },
    [isOwner, onCoverChange, project.id],
  );

  return (
    <article className={`esi-vault-pin ${pinHeightClass(project.id)}`}>
      {isOwner ? (
        <input
          id={fileInputId}
          ref={fileRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          className="sr-only"
          onChange={(ev) => void onStillSelected(ev)}
        />
      ) : null}

      <div className="esi-vault-pin__media">
        <Link
          href={`/projects/${project.id}?tab=chronicle`}
          className="esi-vault-pin__link"
          aria-label={`Open ${project.title}`}
        >
          {coverUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={coverUrl} alt="" className="esi-vault-pin__img" />
          ) : (
            <span className="esi-vault-pin__empty">
              <span className="esi-vault-pin__empty-label">Seal face</span>
              {isOwner ? (
                <span className="esi-vault-pin__empty-hint">Add a still</span>
              ) : null}
            </span>
          )}
        </Link>

        {pinned ? <span className="esi-vault-pin__pulse-dot" title="Pinned" aria-hidden /> : null}

        {isOwner ? (
          <div className="esi-vault-pin__chrome" data-vault-pin-menu={project.id}>
            <button
              type="button"
              className="esi-vault-pin__more"
              aria-label="Vault options"
              aria-expanded={menuOpen}
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setMenuOpen((o) => !o);
              }}
            >
              ···
            </button>
            {menuOpen ? (
              <div className="esi-vault-pin__menu" role="menu">
                <button type="button" role="menuitem" onClick={openStillPicker} disabled={stillBusy}>
                  {stillBusy ? "Uploading…" : coverUrl ? "Change still" : "Add still"}
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={(e) => void handlePinToggle(e)}
                  disabled={pinBusy || (!eligible && !pinned)}
                >
                  {pinBusy ? "…" : pinned ? "Unpin" : "Pin on profile"}
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className="is-danger"
                  onClick={(e) => void handleDelete(e)}
                  disabled={deleting}
                >
                  {deleting ? "…" : "Delete"}
                </button>
              </div>
            ) : null}
          </div>
        ) : null}

        {isOwner && !coverUrl ? (
          <button
            type="button"
            className="esi-vault-pin__add"
            onClick={openStillPicker}
            disabled={stillBusy}
          >
            {stillBusy ? "…" : "+ Still"}
          </button>
        ) : null}
      </div>

      <div className="esi-vault-pin__meta">
        <Link href={`/projects/${project.id}?tab=chronicle`} className="esi-vault-pin__title">
          {project.title}
        </Link>
        <p className="esi-vault-pin__sub">
          {lastActivity}
          {" · "}
          {stateLabel}
          {isShared && ownerSlug ? ` · @${ownerSlug}` : ""}
          {isOwner ? ` · ${visibilityLabel(project.visibility)}` : ""}
        </p>
        {msg ? <p className="esi-vault-pin__msg">{msg}</p> : null}
      </div>
    </article>
  );
}
