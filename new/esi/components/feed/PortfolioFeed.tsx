"use client";

import { useState } from "react";
import Link from "next/link";
import type { ProfileMoment } from "@/types/profile";
import { isSyntheticProjectMoment } from "@/lib/portfolio/build-public-feed";
import type { PortfolioFeedMoment } from "@/lib/portfolio/explore-feed";
import { chroniclePhaseForMoment } from "@/lib/portfolio/chronicle-phases";
import { ChronicleTimelapse } from "@/components/feed/ChronicleTimelapse";
import { FramedImage } from "@/components/ui/ImageFrameEditor";

type PortfolioFeedProps = {
  moments: PortfolioFeedMoment[];
  emptyTitle: string;
  emptyBody: string;
  onDelete?: (id: string) => void;
  vaultLinkOverride?: string;
  profileHandle?: string;
  isOwner?: boolean;
  onMediaPositionChange?: (momentId: string, position: string) => void;
  showAuthor?: boolean;
};

function formatWhen(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

function kindLabel(kind: ProfileMoment["kind"]): string {
  switch (kind) {
    case "media":
      return "Photo / video";
    case "project":
      return "Vault update";
    case "live":
      return "Live moment";
    case "behind":
      return "Behind the scenes";
    default:
      return "Moment";
  }
}

function cardSizeClass(moment: ProfileMoment): string {
  if (moment.mediaUrl) return "esi-portfolio-feed__card--tall";
  if (moment.kind === "project" && (moment.stateCount ?? 0) >= 8) return "esi-portfolio-feed__card--wide";
  return "esi-portfolio-feed__card--base";
}

export function PortfolioFeed({
  moments,
  emptyTitle,
  emptyBody,
  onDelete,
  vaultLinkOverride,
  profileHandle,
  isOwner = false,
  onMediaPositionChange,
  showAuthor = false,
}: PortfolioFeedProps) {
  const [expandedId, setExpandedId] = useState<string | null>(null);

  async function copyShareLink(handle?: string) {
    const h = handle ?? profileHandle;
    if (!h || typeof window === "undefined") return;
    const url = `${window.location.origin}/u/${h}`;
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      // ignore
    }
  }

  if (moments.length === 0) {
    return (
      <div className="esi-feed__empty">
        <p className="esi-feed__empty-title">{emptyTitle}</p>
        <p className="esi-feed__empty-body">{emptyBody}</p>
      </div>
    );
  }

  return (
    <div className="esi-portfolio-feed" role="list">
      {moments.map((moment) => {
        const expanded = expandedId === moment.id;
        const phase = chroniclePhaseForMoment(moment);
        const vaultHref = vaultLinkOverride ?? (moment.projectId ? `/projects/${moment.projectId}` : null);
        const itemHandle = moment.author?.handle ?? profileHandle;
        const authorInitials = moment.author
          ? moment.author.displayName
              .split(/\s+/)
              .map((p) => p[0])
              .join("")
              .slice(0, 2)
              .toUpperCase()
          : "";

        return (
          <article
            key={moment.author ? `${moment.author.handle}-${moment.id}` : moment.id}
            className={`esi-portfolio-feed__card ${cardSizeClass(moment)}${expanded ? " is-expanded" : ""}`}
            role="listitem"
          >
            {showAuthor && moment.author ? (
              <Link href={`/u/${moment.author.handle}`} className="esi-portfolio-feed__author">
                <span className="esi-portfolio-feed__author-avatar" aria-hidden>
                  {moment.author.avatarUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={moment.author.avatarUrl} alt="" />
                  ) : (
                    authorInitials
                  )}
                </span>
                <span className="esi-portfolio-feed__author-meta">
                  <span className="esi-portfolio-feed__author-handle">@{moment.author.handle}</span>
                  <span className="esi-portfolio-feed__author-name">{moment.author.displayName}</span>
                </span>
              </Link>
            ) : null}
            <button
              type="button"
              className="esi-portfolio-feed__card-hit"
              aria-expanded={expanded}
              onClick={() => setExpandedId(expanded ? null : moment.id)}
            >
              <div className="esi-portfolio-feed__card-media">
                {moment.projectId && isSyntheticProjectMoment(moment.id) ? (
                  <ChronicleTimelapse
                    projectId={moment.projectId}
                    projectTitle={moment.projectTitle}
                    stateCount={moment.stateCount}
                    phase={phase}
                  />
                ) : moment.mediaUrl ? (
                  moment.mediaKind === "video" ? (
                    <video src={moment.mediaUrl} className="esi-portfolio-feed__visual" muted playsInline controls />
                  ) : (
                    <FramedImage
                      src={moment.mediaUrl}
                      objectPosition={moment.mediaObjectPosition ?? "50% 50%"}
                      editable={isOwner && expanded}
                      onPositionChange={(pos) => onMediaPositionChange?.(moment.id, pos)}
                      className="esi-portfolio-feed__visual-wrap"
                    />
                  )
                ) : (
                  <div className="esi-portfolio-feed__placeholder">
                    <span className="esi-portfolio-feed__phase">{phase}</span>
                    <span className="esi-portfolio-feed__kind">{kindLabel(moment.kind)}</span>
                    {moment.projectTitle ? (
                      <strong className="esi-portfolio-feed__project">{moment.projectTitle}</strong>
                    ) : null}
                    {moment.stateCount != null ? (
                      <span className="esi-portfolio-feed__meta">{moment.stateCount} states</span>
                    ) : null}
                  </div>
                )}
                <span className="esi-portfolio-feed__expand-hint">
                  {expanded ? "Close" : "More"}
                </span>
              </div>

              <div className="esi-portfolio-feed__card-body">
                <div className="esi-portfolio-feed__card-head">
                  <span className="esi-feed__card-badge">{kindLabel(moment.kind)}</span>
                  <time className="esi-feed__card-time" dateTime={moment.createdAt}>
                    {formatWhen(moment.createdAt)}
                  </time>
                </div>
                <p className="esi-portfolio-feed__caption">{moment.caption}</p>
              </div>
            </button>

            {expanded ? (
              <div className="esi-portfolio-feed__drawer">
                <p className="esi-portfolio-feed__drawer-phase">Chronicle · {phase}</p>
                <p className="esi-portfolio-feed__drawer-caption">{moment.caption}</p>

                <div className="esi-portfolio-feed__actions">
                  {vaultHref ? (
                    <>
                      <Link href={vaultHref} className="esi-portfolio-feed__action">
                        Open vault
                      </Link>
                      {isOwner ? (
                        <Link href="/studio" className="esi-portfolio-feed__action">
                          Time machine
                        </Link>
                      ) : null}
                    </>
                  ) : null}
                  {profileHandle || itemHandle ? (
                    <Link
                      href={`/u/${itemHandle}`}
                      className="esi-portfolio-feed__action"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {showAuthor ? "View profile" : "Public page"}
                    </Link>
                  ) : null}
                  <button
                    type="button"
                    className="esi-portfolio-feed__action"
                    onClick={() => copyShareLink(itemHandle)}
                  >
                    Copy link
                  </button>
                </div>

                {onDelete && !isSyntheticProjectMoment(moment.id) ? (
                  <button
                    type="button"
                    className="esi-feed__card-delete"
                    onClick={() => onDelete(moment.id)}
                  >
                    Remove from feed
                  </button>
                ) : null}
              </div>
            ) : null}
          </article>
        );
      })}
    </div>
  );
}
