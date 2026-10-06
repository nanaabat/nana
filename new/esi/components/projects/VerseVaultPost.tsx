"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { useRouter } from "next/navigation";
import { VaultFinalTurntable } from "@/components/chronicle/VaultFinalTurntable";
import { useInView, usePublicVaultFrames } from "@/components/chronicle/usePublicVaultFrames";
import {
  CHRONICLE_FRAMING_ASPECT,
  type ChronicleFraming,
} from "@/lib/chronicle/chronicle-turntable";
import type { PublicChronicleFrame } from "@/lib/db/public-chronicle";
import { PaidPlanMark } from "./PaidPlanMark";
import { VaultEngagementRail } from "./VaultEngagementRail";
import { VaultFaceMedia } from "./VaultFaceMedia";
import { VaultTraceSheet } from "./VaultTraceSheet";
import { publicVaultDetailsHref } from "@/lib/projects/public-vault-href";
import { sanitizeAvatarUrl } from "@/lib/profile/avatar-url";
import { vaultversePersonHref } from "@/lib/vaultverse/profile-href";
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

/** @deprecated Prefer VerseFeedCard; kept for Vous pill typing. */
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
  /** Opens tracing paper (draw) after sheet Draw, or from dock New. */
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
  parentTraceId?: string;
  overlayLayers?: string[];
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

/** Every public moment and Seal as a traceable still, newest first. */
function momentPicks(frames: PublicChronicleFrame[]): VerseTripPick[] {
  const out: VerseTripPick[] = [];
  const seen = new Set<string>();
  for (let i = frames.length - 1; i >= 0; i--) {
    const frame = frames[i]!;
    if (frame.previewKind !== "image" || !frame.previewUrl || seen.has(frame.stateId)) continue;
    seen.add(frame.stateId);
    out.push({
      mediaKind: frame.isSealTip ? "seal" : "moment",
      mediaUrl: frame.previewUrl,
      mediaMediaKind: "image",
      recordId: null,
      stateId: frame.stateId,
      createdAt: frame.createdAt,
      label: frame.label,
    });
  }
  return out;
}

/**
 * Verse post: squircle avatar + name + paid tick (no @handle),
 * main still + side Moments/Seals, engagement rail, Trace sheet.
 */
export function VerseVaultPost({ post, onOpenTrace }: Props) {
  const router = useRouter();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [traceCount, setTraceCount] = useState(Number(post.trace_count || 0));
  const [active, setActive] = useState<VerseTripPick>({
    mediaKind: post.mediaKind,
    mediaUrl: post.mediaUrl,
    mediaMediaKind: post.mediaMediaKind,
    recordId: post.recordId,
    stateId: post.stateId,
    createdAt: post.createdAt,
    label: post.label,
  });

  useEffect(() => {
    setTraceCount(Number(post.trace_count || 0));
  }, [post.trace_count, post.id]);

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
  const primary: VerseTripPick = { mediaKind: post.mediaKind, mediaUrl: post.mediaUrl,
    mediaMediaKind: post.mediaMediaKind, recordId: post.recordId, stateId: post.stateId,
    createdAt: post.createdAt, label: post.label };
  const cardRef = useRef<HTMLElement>(null);
  const { near } = useInView(cardRef, "600px 0px");
  const frames = usePublicVaultFrames(post.projectId, near);
  const [framing, setFraming] = useState<ChronicleFraming | null>(null);
  const sides = useMemo(() => {
    const all = frames?.length ? momentPicks(frames) : post.sides ?? [];
    const rest = all.filter(
      (pick) => !(pick.stateId && pick.stateId === primary.stateId && pick.mediaUrl === primary.mediaUrl),
    );
    return rest.length ? [primary, ...rest] : [];
    // primary is rebuilt from post each render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [frames, post.sides, post.id]);
  const isPrimary =
    active.mediaUrl === primary.mediaUrl &&
    active.recordId === primary.recordId &&
    active.stateId === primary.stateId;
  const avatar = sanitizeAvatarUrl(post.owner_avatar_url);

  const openTraceSheet = useCallback(() => {
    setSheetOpen(true);
  }, []);

  const openDrawPaper = useCallback(() => {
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
    setSheetOpen(false);
    if (onOpenTrace) {
      onOpenTrace(target);
      return;
    }
  }, [active, onOpenTrace, post.projectId, post.title]);

  const updateTraceCount = useCallback((n: number) => setTraceCount(n), []);
  const traceOnTrace = useCallback((target: VerseTraceTarget) => {
    setSheetOpen(false);
    onOpenTrace?.(target);
  }, [onOpenTrace]);

  return (
    <article
      ref={cardRef}
      className="esi-verse-post"
      data-media-kind={active.mediaKind}
      data-framing={framing ?? undefined}
      style={
        framing
          ? ({ "--esi-verse-aspect": CHRONICLE_FRAMING_ASPECT[framing] } as CSSProperties)
          : undefined
      }
    >
      <header className="esi-verse-post__people">
        <Link
          href={
            handle
              ? vaultversePersonHref(
                  handle,
                  typeof window !== "undefined" ? window.location.hostname : null,
                )
              : vaultHref
          }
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
                    href={vaultversePersonHref(
                      c.handle,
                      typeof window !== "undefined" ? window.location.hostname : null,
                    )}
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
        <div
          className="esi-verse-post__face"
          role="link"
          tabIndex={0}
          aria-label={`Open ${active.mediaKind === "seal" ? "Seal" : active.mediaKind === "moment" ? "Moment" : "vault"} in ${post.title}`}
          onClick={() => router.push(mediaHref)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              router.push(mediaHref);
            }
          }}
        >
          {isPrimary ? (
            <VaultFinalTurntable
              projectId={post.projectId}
              frames={frames}
              fallbackSrc={post.mediaUrl}
              fallbackKind={post.mediaMediaKind}
              placeholder={display}
              className="esi-verse-post__media"
              label={`${post.title}, final Seal`}
              onFraming={setFraming}
            />
          ) : (
            <VaultFaceMedia
              src={active.mediaUrl}
              kind={active.mediaMediaKind}
              className="esi-verse-post__media"
              videoClassName="esi-verse-post__media esi-verse-post__video"
              placeholder={display}
              playInView
            />
          )}
        </div>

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
                    aria-label={`${side.mediaKind === "face" ? "Vault" : side.mediaKind === "seal" ? "Seal" : "Moment"}: ${side.label}`}
                    onClick={() => setActive(side)}
                  >
                    <VaultFaceMedia
                      src={side.mediaUrl}
                      kind={side.mediaMediaKind}
                      className="esi-verse-post__side-media"
                      videoClassName="esi-verse-post__side-media esi-verse-post__video"
                      playInView={false}
                    />
                    <span className="esi-verse-post__side-kind" aria-hidden>
                      {side.mediaKind === "face" ? "V" : side.mediaKind === "seal" ? "S" : "M"}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        ) : null}
      </div>

      <p className="esi-verse-post__caption"><Link href={vaultHref}>{post.title}</Link>
        {active.mediaKind !== "face" && active.label && !/^(vault|moment|seal)$/i.test(active.label.trim()) ? <span>{active.label}</span> : null}
      </p>
      <VaultEngagementRail
        projectId={post.projectId}
        loved={Boolean(post.starred_by_me)}
        loves={Number(post.star_count || 0)}
        traces={traceCount}
        forks={Number(post.fork_count || 0)}
        shares={Number(post.share_count || 0)}
        shareUrl={mediaHref}
        onTrace={openTraceSheet}
        onFork={() => router.push(`/projects/${post.projectId}?fork=1`)}
      />

      <VaultTraceSheet
        open={sheetOpen}
        projectId={post.projectId}
        title={post.title}
        initialCount={traceCount}
        onClose={() => setSheetOpen(false)}
        onDraw={onOpenTrace ? openDrawPaper : undefined}
        onTrace={onOpenTrace ? traceOnTrace : undefined}
        onCountChange={updateTraceCount}
      />
    </article>
  );
}


