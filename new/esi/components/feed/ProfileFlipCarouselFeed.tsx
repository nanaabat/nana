"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import type { ProfileMoment } from "@/types/profile";
import { isSyntheticProjectMoment } from "@/lib/portfolio/build-public-feed";
import type { PortfolioFeedMoment } from "@/lib/portfolio/explore-feed";
import { chroniclePhaseForMoment } from "@/lib/portfolio/chronicle-phases";
import { ChronicleTimelapse } from "@/components/feed/ChronicleTimelapse";
import { FramedImage } from "@/components/ui/ImageFrameEditor";

type Props = {
  moments: PortfolioFeedMoment[];
  emptyTitle: string;
  emptyBody: string;
  onDelete?: (id: string) => void;
  vaultLinkOverride?: string;
  profileHandle?: string;
  isOwner?: boolean;
  onMediaPositionChange?: (momentId: string, position: string) => void;
};

function formatWhen(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function cardTitle(moment: ProfileMoment): string {
  if (moment.projectTitle) return moment.projectTitle;
  if (moment.caption.trim()) return moment.caption.trim().slice(0, 72);
  switch (moment.kind) {
    case "media":
      return "Photo moment";
    case "live":
      return "Live moment";
    case "behind":
      return "Behind the scenes";
    default:
      return "Chronicle moment";
  }
}

function cardDescription(moment: ProfileMoment, phase: string): string {
  if (moment.stateCount != null && isSyntheticProjectMoment(moment.id)) {
    return `${moment.stateCount} version${moment.stateCount === 1 ? "" : "s"} on the timeline · ${phase}`;
  }
  return moment.caption || `${phase} · ${formatWhen(moment.createdAt)}`;
}

export function ProfileFlipCarouselFeed({
  moments,
  emptyTitle,
  emptyBody,
  onDelete,
  vaultLinkOverride,
  profileHandle,
  isOwner = false,
  onMediaPositionChange,
}: Props) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [flippedId, setFlippedId] = useState<string | null>(null);

  async function copyShareLink() {
    if (!profileHandle || typeof window === "undefined") return;
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/u/${profileHandle}`);
    } catch {
      // ignore
    }
  }

  function scrollByCard(direction: -1 | 1) {
    const track = trackRef.current;
    if (!track) return;
    const card = track.querySelector<HTMLElement>(".esi-flip-card");
    const step = card ? card.offsetWidth + 16 : 320;
    track.scrollBy({ left: direction * step, behavior: "smooth" });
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
    <div className="esi-flip-carousel">
      <div ref={trackRef} className="esi-flip-carousel__track" role="list">
        {moments.map((moment) => {
          const phase = chroniclePhaseForMoment(moment);
          const vaultHref =
            vaultLinkOverride ?? (moment.projectId ? `/projects/${moment.projectId}` : null);
          const isChronicle = Boolean(moment.projectId && isSyntheticProjectMoment(moment.id));
          const flipped = flippedId === moment.id;
          const title = cardTitle(moment);
          const description = cardDescription(moment, phase);

          return (
            <article key={moment.id} className="esi-flip-card" role="listitem">
              <div className={`esi-flip-card__inner${flipped ? " is-flipped" : ""}`}>
                <div className="esi-flip-card__face esi-flip-card__front">
                  <div className="esi-flip-card__visual">
                    {isChronicle ? (
                      <ChronicleTimelapse
                        projectId={moment.projectId!}
                        projectTitle={moment.projectTitle}
                        stateCount={moment.stateCount}
                        phase={phase}
                        feedMode
                        carouselMode
                      />
                    ) : moment.mediaUrl ? (
                      moment.mediaKind === "video" ? (
                        <video
                          src={moment.mediaUrl}
                          className="esi-flip-card__media"
                          muted
                          playsInline
                          controls
                          loop
                        />
                      ) : (
                        <FramedImage
                          src={moment.mediaUrl}
                          objectPosition={moment.mediaObjectPosition ?? "50% 50%"}
                          editable={isOwner && flipped}
                          onPositionChange={(pos) => onMediaPositionChange?.(moment.id, pos)}
                          className="esi-flip-card__media-wrap"
                        />
                      )
                    ) : (
                      <div className="esi-flip-card__placeholder">
                        <span className="esi-flip-card__phase">{phase}</span>
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    className="esi-flip-card__copy"
                    onClick={() => setFlippedId(moment.id)}
                  >
                    {!isChronicle ? (
                      <span className="esi-flip-card__ii1" title="From II.I">
                        II.I
                      </span>
                    ) : null}
                    <strong className="esi-flip-card__title">{title}</strong>
                    <span className="esi-flip-card__desc">{description}</span>
                    <span className="esi-flip-card__turn">Tap for details</span>
                  </button>
                </div>

                <div className="esi-flip-card__face esi-flip-card__back">
                  <span className="esi-flip-card__back-phase">{phase}</span>
                  <p className="esi-flip-card__back-caption">{moment.caption}</p>
                  <time className="esi-flip-card__back-time" dateTime={moment.createdAt}>
                    {formatWhen(moment.createdAt)}
                  </time>
                  <div className="esi-flip-card__back-actions">
                    {vaultHref ? (
                      <Link href={vaultHref} className="esi-flip-card__link">
                        Open vault
                      </Link>
                    ) : null}
                    {isOwner && isChronicle ? (
                      <Link href="/studio" className="esi-flip-card__link">
                        Time machine
                      </Link>
                    ) : null}
                    <button type="button" className="esi-flip-card__link" onClick={copyShareLink}>
                      Share
                    </button>
                  </div>
                  {onDelete && !isSyntheticProjectMoment(moment.id) ? (
                    <button
                      type="button"
                      className="esi-flip-card__delete"
                      onClick={() => onDelete(moment.id)}
                    >
                      Remove
                    </button>
                  ) : null}
                  <button
                    type="button"
                    className="esi-flip-card__back-close"
                    onClick={() => setFlippedId(null)}
                  >
                    Back
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {moments.length > 1 ? (
        <div className="esi-flip-carousel__nav" aria-hidden={false}>
          <button
            type="button"
            className="esi-flip-carousel__arrow"
            aria-label="Previous"
            onClick={() => scrollByCard(-1)}
          >
            ‹
          </button>
          <button
            type="button"
            className="esi-flip-carousel__arrow"
            aria-label="Next"
            onClick={() => scrollByCard(1)}
          >
            ›
          </button>
        </div>
      ) : null}
    </div>
  );
}
