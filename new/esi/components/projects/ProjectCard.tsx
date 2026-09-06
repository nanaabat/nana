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
import { softVaultFaceStorageError, VAULT_FACE_ACCEPT } from "@/lib/projects/vault-face-media";
import { uploadVaultFaceClient } from "@/lib/projects/vault-face-upload-client";
import type { ProjectWithMeta } from "@/types/project";
import { VaultFaceMedia } from "./VaultFaceMedia";
import { VaultStillAdjustModal } from "./VaultStillAdjustModal";

interface ProjectCardProps {
  project: ProjectWithMeta;
  /** Decoded pin ids: null = never customized. */
  pinIds?: string[] | null;
  /** All owned vaults (for soft-default seed when never customized). */
  ownedProjects?: ProjectWithMeta[];
  onPinsChange?: (next: string[]) => void;
  /** Local cover update after manual face upload. */
  onCoverChange?: (
    projectId: string,
    coverPreviewUrl: string,
    coverMediaKind?: "image" | "video" | null,
  ) => void;
  /** Hide title/meta under the still (feed / slim masonry). */
  stillsOnly?: boolean;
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
  stillsOnly = false,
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
  const [coverKind, setCoverKind] = useState<"image" | "video" | null>(
    project.cover_media_kind === "video" ? "video" : project.cover_media_kind === "image" ? "image" : null,
  );
  const [msg, setMsg] = useState<string | null>(null);
  const [adjustSrc, setAdjustSrc] = useState<string | null>(null);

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
    setCoverKind(
      project.cover_media_kind === "video"
        ? "video"
        : project.cover_media_kind === "image"
          ? "image"
          : null,
    );
  }, [project.cover_preview_url, project.cover_media_kind]);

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

  useEffect(() => {
    return () => {
      if (adjustSrc?.startsWith("blob:")) URL.revokeObjectURL(adjustSrc);
    };
  }, [adjustSrc]);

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

  const openStillPicker = useCallback((e?: React.MouseEvent) => {
    e?.preventDefault();
    e?.stopPropagation();
    setMenuOpen(false);
    fileRef.current?.click();
  }, []);

  const uploadFace = useCallback(
    async (file: File, kind: "image" | "video") => {
      setStillBusy(true);
      setMsg(null);
      try {
        const data = await uploadVaultFaceClient(project.id, file);
        const url = String(data.cover_preview_url || "").trim();
        if (url) {
          const bust = `${url}${url.includes("?") ? "&" : "?"}v=${Date.now()}`;
          setCoverUrl(bust);
          setCoverKind(data.cover_media_kind);
          onCoverChange?.(project.id, bust, data.cover_media_kind);
        }
        if (adjustSrc?.startsWith("blob:")) URL.revokeObjectURL(adjustSrc);
        setAdjustSrc(null);
        setMsg(null);
      } catch (err) {
        setMsg(softVaultFaceStorageError(err));
        throw err instanceof Error ? err : new Error(softVaultFaceStorageError(err));
      } finally {
        setStillBusy(false);
      }
    },
    [adjustSrc, onCoverChange, project.id],
  );

  const onStillFilePicked = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = "";
      if (!file || !isOwner) return;
      const isVideo = file.type.startsWith("video/") || /\.(mp4|webm|mov|m4v)$/i.test(file.name);
      const isImage = file.type.startsWith("image/");
      if (!isVideo && !isImage) {
        setMsg("Pick a photo or short video");
        return;
      }
      setMsg(null);
      if (isVideo) {
        if (adjustSrc?.startsWith("blob:")) URL.revokeObjectURL(adjustSrc);
        setAdjustSrc(null);
        void uploadFace(file, "video").catch(() => {});
        return;
      }
      if (adjustSrc?.startsWith("blob:")) URL.revokeObjectURL(adjustSrc);
      setAdjustSrc(URL.createObjectURL(file));
    },
    [adjustSrc, isOwner, uploadFace],
  );

  const onStillFaceClick = useCallback(
    (e: React.MouseEvent) => {
      if (!isOwner) return;
      e.preventDefault();
      e.stopPropagation();
      if (coverUrl && coverKind !== "video") {
        setAdjustSrc(coverUrl);
        return;
      }
      openStillPicker();
    },
    [coverKind, coverUrl, isOwner, openStillPicker],
  );

  const vaultHref = `/projects/${project.id}?tab=chronicle`;
  const faceLabel = coverKind === "video" ? "video" : "still";

  return (
    <article className={`esi-vault-pin ${pinHeightClass(project.id)}${stillsOnly ? " esi-vault-pin--stills" : ""}`}>
      {isOwner ? (
        <input
          id={fileInputId}
          ref={fileRef}
          type="file"
          accept={VAULT_FACE_ACCEPT}
          className="sr-only"
          onChange={onStillFilePicked}
        />
      ) : null}

      {adjustSrc ? (
        <VaultStillAdjustModal
          src={adjustSrc}
          title={coverUrl ? "Change still" : "Add still"}
          busy={stillBusy}
          onCancel={() => {
            if (stillBusy) return;
            if (adjustSrc.startsWith("blob:")) URL.revokeObjectURL(adjustSrc);
            setAdjustSrc(null);
          }}
          onConfirm={async (file) => {
            await uploadFace(file, "image");
          }}
        />
      ) : null}

      <div className="esi-vault-pin__media">
        {isOwner ? (
          <button
            type="button"
            className="esi-vault-pin__face"
            onClick={onStillFaceClick}
            aria-label={
              coverUrl
                ? `Change ${faceLabel} for ${project.title}`
                : `Add still or video for ${project.title}`
            }
            disabled={stillBusy}
          >
            {coverUrl ? (
              <VaultFaceMedia
                src={coverUrl}
                kind={coverKind}
                className="esi-vault-pin__img"
                videoClassName="esi-vault-pin__img esi-vault-pin__video"
              />
            ) : (
              <span className="esi-vault-pin__empty">
                <span className="esi-vault-pin__plus" aria-hidden>
                  +
                </span>
              </span>
            )}
          </button>
        ) : (
          <Link href={vaultHref} className="esi-vault-pin__link" aria-label={`Open ${project.title}`}>
            {coverUrl ? (
              <VaultFaceMedia
                src={coverUrl}
                kind={coverKind}
                className="esi-vault-pin__img"
                videoClassName="esi-vault-pin__img esi-vault-pin__video"
              />
            ) : (
              <span className="esi-vault-pin__empty" />
            )}
          </Link>
        )}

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
                <Link href={vaultHref} role="menuitem" className="esi-vault-pin__menu-link" onClick={() => setMenuOpen(false)}>
                  Open vault
                </Link>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    if (coverUrl && coverKind !== "video") setAdjustSrc(coverUrl);
                    else openStillPicker();
                  }}
                  disabled={stillBusy}
                >
                  {stillBusy ? "Saving…" : coverUrl ? "Change face" : "Add face"}
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    openStillPicker();
                  }}
                  disabled={stillBusy}
                >
                  Upload photo or video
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
      </div>

      {!stillsOnly ? (
        <div className="esi-vault-pin__meta">
          <Link href={vaultHref} className="esi-vault-pin__title">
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
      ) : msg ? (
        <p className="esi-vault-pin__msg esi-vault-pin__msg--float">{msg}</p>
      ) : null}
    </article>
  );
}
