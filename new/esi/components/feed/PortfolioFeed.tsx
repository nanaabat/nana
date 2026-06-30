"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import type { ProfileMoment } from "@/types/profile";
import { isSyntheticProjectMoment } from "@/lib/portfolio/build-public-feed";
import { chroniclePhaseForMoment } from "@/lib/portfolio/chronicle-phases";
import { ChronicleTimelapse } from "@/components/feed/ChronicleTimelapse";
import { FramedImage } from "@/components/ui/ImageFrameEditor";

type PortfolioFeedProps = {
  moments: ProfileMoment[];
  emptyTitle: string;
  emptyBody: string;
  onDelete?: (id: string) => void;
  vaultLinkOverride?: string;
  profileHandle?: string;
  isOwner?: boolean;
  onMediaPositionChange?: (momentId: string, position: string) => void;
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
}: PortfolioFeedProps) {
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const shareUrl = useMemo(() => {
    if (typeof window === "undefined" || !profileHandle) return null;
    return `${window.location.origin}/u/${profileHandle}`;
  }, [profileHandle]);

  if (moments.length === 0) {
    return (
      <div className="esi-feed__empty">
        <p className="esi-feed__empty-title">{emptyTitle}</p>
        <p className="esi-feed__empty-body">{emptyBody}</p>
      </div>
    );
  }

  async function copyShareLink() {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
    } catch {
      // ignore
    }
  }

  return (
    <div className="esi-portfolio-feed" role="list">
      {moments.map((moment) => {
        const expanded = expandedId === moment.id;
        const phase = chroniclePhaseForMoment(moment);
        const vaultHref = vaultLinkOverride ?? (moment.projectId ? `/projects/${moment.projectId}` : null);

        return (
          <article
            key={moment.id}
            className={`esi-portfolio-feed__card ${cardSizeClass(moment)}${expanded ? " is-expanded" : ""}`}
            role="listitem"
          >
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
                  {profileHandle ? (
                    <Link
                      href={`/u/${profileHandle}`}
                      className="esi-portfolio-feed__action"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Public page
                    </Link>
                  ) : null}
                  <button type="button" className="esi-portfolio-feed__action" onClick={copyShareLink}>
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
