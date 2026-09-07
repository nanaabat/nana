"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { PaidPlanMark } from "./PaidPlanMark";
import { VaultEngagementRail } from "./VaultEngagementRail";
import { VaultFaceMedia } from "./VaultFaceMedia";
import { publicVaultDetailsHref } from "@/lib/projects/public-vault-href";
import { sanitizeAvatarUrl } from "@/lib/profile/avatar-url";
import type { PlanSlug } from "@/types/user";
import type { VerseMediaKind, VerseTripPick } from "@/lib/vaultverse/verse-feed";

export type VerseCollaborator = {
  userId: string;
  handle: string;
  displayName: string;
  avatarUrl: string | null;
};

export type VerseFeedCard = {
  id: string;
  projectId: string;
  title: string;
  slug: string;
  owner_handle: string;
  owner_display_name?: string | null;
  owner_avatar_url?: string | null;
  owner_plan?: PlanSlug | string | null;
  mediaKind: VerseMediaKind;
  mediaUrl: string;
  mediaMediaKind: "image" | "video";
  recordId: string | null;
  stateId: string | null;
  createdAt: string;
  label: string;
  sides?: VerseTripPick[];
  star_count?: number;
  fork_count?: number;
  trace_count?: number;
  share_count?: number;
  starred_by_me?: boolean;
  collaborators?: VerseCollaborator[];
};

/** @deprecated Prefer VerseFeedCard; kept for Vaultverse pill typing. */
export type VerseVaultHit = {
  id: string;
  title: string;
  slug: string;
  cover_preview_url?: string | null;
  cover_media_kind?: "image" | "video" | null;
  owner_handle: string;
  owner_display_name?: string | null;
  owner_avatar_url?: string | null;
  owner_plan?: PlanSlug | string | null;
  star_count?: number;
  fork_count?: number;
  trace_count?: number;
  share_count?: number;
  starred_by_me?: boolean;
  collaborators?: VerseCollaborator[];
};

type Props = {
  post: VerseFeedCard;
  onOpenTrace?: (target: VerseTraceTarget) => void;
};

export type VerseTraceTarget = {
  projectId: string;
  title: string;
  mediaKind: VerseMediaKind;
  mediaUrl: string;
  mediaMediaKind: "image" | "video";
  recordId: string | null;
  stateId: string | null;
  label: string;
};

type TraceRow = {
  id: string;
  body: string;
  createdAt: string;
  handle?: string | null;
  displayName?: string | null;
  overlay?: Record<string, unknown>;
};

function mediaHrefFor(
  vaultHref: string,
  stateId: string | null,
  recordId: string | null,
): string {
  const tip = stateId || recordId;
  if (!tip) return vaultHref;
  return `${vaultHref}${vaultHref.includes("?") ? "&" : "?"}state=${encodeURIComponent(tip)}`;
}

/**
 * Verse post: squircle avatar + name + paid tick (no @handle),
 * main still + side Moments/Seals, engagement rail.
 */
export function VerseVaultPost({ post, onOpenTrace }: Props) {
  const router = useRouter();
  const [traceOpen, setTraceOpen] = useState(false);
  const [traceCount, setTraceCount] = useState(Number(post.trace_count || 0));
  const [traces, setTraces] = useState<TraceRow[]>([]);
  const [tracesLoaded, setTracesLoaded] = useState(false);
  const [active, setActive] = useState<VerseTripPick>({
    mediaKind: post.mediaKind,
    mediaUrl: post.mediaUrl,
    mediaMediaKind: post.mediaMediaKind,
    recordId: post.recordId,
    stateId: post.stateId,
    createdAt: post.createdAt,
    label: post.label,
  });

  const handle = String(post.owner_handle || "").replace(/^@/, "");
  const display = String(post.owner_display_name || handle || "Vault").trim() || "Vault";
  const vaultHref = publicVaultDetailsHref({
    handle,
    vaultId: post.projectId,
    slug: post.slug,
    visibility: "public",
  });
  const mediaHref = mediaHrefFor(vaultHref, active.stateId, active.recordId);
  const collabs = post.collaborators ?? [];
  const sides = post.sides ?? [];
  const avatar = sanitizeAvatarUrl(post.owner_avatar_url);

  const loadTraces = useCallback(async () => {
    try {
      const res = await fetch(`/api/projects/${post.projectId}/trace`, {
        cache: "no-store",
        credentials: "include",
      });
      if (!res.ok) return;
      const data = (await res.json()) as { traces?: TraceRow[] };
      setTraces(data.traces ?? []);
      setTracesLoaded(true);
    } catch {
      /* ignore */
    }
  }, [post.projectId]);

  useEffect(() => {
    if (!traceOpen || tracesLoaded) return;
    void loadTraces();
  }, [traceOpen, tracesLoaded, loadTraces]);

  const openTracePaper = useCallback(() => {
    const target: VerseTraceTarget = {
      projectId: post.projectId,
      title: post.title,
      mediaKind: active.mediaKind,
      mediaUrl: active.mediaUrl,
      mediaMediaKind: active.mediaMediaKind,
      recordId: active.recordId,
      stateId: active.stateId,
      label: active.label,
    };
    if (onOpenTrace) {
      onOpenTrace(target);
      return;
    }
    setTraceOpen((o) => !o);
  }, [active, onOpenTrace, post.projectId, post.title]);

  return (
    <article className="esi-verse-post" data-media-kind={active.mediaKind}>
      <header className="esi-verse-post__people">
        <Link
          href={handle ? `/u/${encodeURIComponent(handle)}` : vaultHref}
          className="esi-verse-post__author"
        >
          <span className="esi-verse-post__av" aria-hidden>
            {avatar ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={avatar} alt="" />
            ) : (
              (display[0] || "?").toUpperCase()
            )}
          </span>
          <span className="esi-verse-post__who">
            <span className="esi-verse-post__name">
              {display}
              <PaidPlanMark plan={post.owner_plan} className="esi-verse-post__mark" />
            </span>
          </span>
        </Link>
        {collabs.length > 0 ? (
          <ul className="esi-verse-post__collabs" aria-label="Vault collaborators">
            {collabs.map((c) => {
              const collabAv = sanitizeAvatarUrl(c.avatarUrl);
              return (
                <li key={c.userId}>
                  <Link
                    href={`/u/${encodeURIComponent(c.handle)}`}
                    className="esi-verse-post__collab"
                    title={c.displayName || c.handle}
                  >
                    {collabAv ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={collabAv} alt="" />
                    ) : (
                      <span aria-hidden>
                        {(c.displayName || c.handle || "?").slice(0, 1).toUpperCase()}
                      </span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : null}
      </header>

      <div className={`esi-verse-post__stage${sides.length > 0 ? " has-sides" : ""}`}>
        <Link
          href={mediaHref}
          className="esi-verse-post__face"
          aria-label={`Open ${active.mediaKind === "seal" ? "Seal" : active.mediaKind === "moment" ? "Moment" : "vault"} in ${post.title}`}
        >
          <VaultFaceMedia
            src={active.mediaUrl}
            kind={active.mediaMediaKind}
            className="esi-verse-post__media"
            videoClassName="esi-verse-post__media esi-verse-post__video"
          />
        </Link>

        {sides.length > 0 ? (
          <ul className="esi-verse-post__sides" aria-label="Moments and Seals">
            {sides.map((side) => {
              const sideKey = `${side.mediaKind}:${side.recordId || side.stateId || side.mediaUrl}`;
              const isOn =
                active.mediaUrl === side.mediaUrl &&
                active.recordId === side.recordId &&
                active.stateId === side.stateId;
              return (
                <li key={sideKey}>
                  <button
                    type="button"
                    className={`esi-verse-post__side${isOn ? " is-on" : ""}`}
                    aria-pressed={isOn}
                    aria-label={`${side.mediaKind === "seal" ? "Seal" : "Moment"}: ${side.label}`}
                    onClick={() => setActive(side)}
                  >
                    <VaultFaceMedia
                      src={side.mediaUrl}
                      kind={side.mediaMediaKind}
                      className="esi-verse-post__side-media"
                      videoClassName="esi-verse-post__side-media esi-verse-post__video"
                    />
                    <span className="esi-verse-post__side-kind" aria-hidden>
                      {side.mediaKind === "seal" ? "S" : "M"}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        ) : null}
      </div>

      <VaultEngagementRail
        projectId={post.projectId}
        loved={Boolean(post.starred_by_me)}
        loves={Number(post.star_count || 0)}
        traces={traceCount}
        forks={Number(post.fork_count || 0)}
        shares={Number(post.share_count || 0)}
        shareUrl={mediaHref}
        onTrace={openTracePaper}
        onFork={() => router.push(`/projects/${post.projectId}?fork=1`)}
      />

      {traceOpen && !onOpenTrace ? (
        <div className="esi-verse-post__trace">
          <p className="esi-verse-post__trace-msg">Use New on the dock for tracing paper.</p>
          {traces.length > 0 ? (
            <ul className="esi-verse-post__trace-list" aria-label="Recent traces">
              {traces.slice(0, 6).map((t) => (
                <li key={t.id} className="esi-verse-post__trace-item">
                  <strong>{t.displayName || t.handle || "Someone"}</strong>
                  <span>{t.body}</span>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
    </article>
  );
}
