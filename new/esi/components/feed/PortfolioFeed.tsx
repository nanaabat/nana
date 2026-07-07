"use client";

import Link from "next/link";
import type { ProfileMoment } from "@/types/profile";
import { isSyntheticProjectMoment } from "@/lib/portfolio/build-public-feed";
import type { PortfolioFeedMoment } from "@/lib/portfolio/explore-feed";
import { chroniclePhaseForMoment } from "@/lib/portfolio/chronicle-phases";
import { ProfileFlipCarouselFeed } from "@/components/feed/ProfileFlipCarouselFeed";
import { PublicVaultMachineEmbed } from "@/components/feed/PublicVaultMachineEmbed";
import { ChronicleTimelapse } from "@/components/feed/ChronicleTimelapse";
import { FramedImage } from "@/components/ui/ImageFrameEditor";

type PortfolioFeedProps = {
  moments: PortfolioFeedMoment[];
  emptyTitle: string;
  emptyBody: string;
  onDelete?: (id: string) => void;
  vaultLinkOverride?: string;
  profileHandle?: string;
  profileDisplayName?: string;
  profileAvatarUrl?: string;
  isOwner?: boolean;
  onMediaPositionChange?: (momentId: string, position: string) => void;
  layout?: "instagram" | "masonry";
  /** Explore = home feed with author on each post. Profile = on /u/handle, no repeated identity. */
  feedContext?: "explore" | "profile";
};

function formatWhen(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

function relativeWhen(iso: string): string {
  const d = new Date(iso);
  const diff = Date.now() - d.getTime();
  const days = Math.floor(diff / 86400000);
  if (days < 1) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days}d ago`;
  return formatWhen(iso);
}

function kindLabel(kind: ProfileMoment["kind"]): string {
  switch (kind) {
    case "media":
      return "Photo";
    case "project":
      return "Chronicle";
    case "live":
      return "Live";
    case "behind":
      return "BTS";
    default:
      return "Moment";
  }
}

function authorInitials(name: string): string {
  return name
    .split(/\s+/)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

export function PortfolioFeed({
  moments,
  emptyTitle,
  emptyBody,
  onDelete,
  vaultLinkOverride,
  profileHandle,
  profileDisplayName,
  profileAvatarUrl,
  isOwner = false,
  onMediaPositionChange,
  layout = "instagram",
  feedContext = "profile",
}: PortfolioFeedProps) {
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

  if (feedContext === "profile") {
    return (
      <ProfileFlipCarouselFeed
        moments={moments}
        emptyTitle={emptyTitle}
        emptyBody={emptyBody}
        onDelete={onDelete}
        vaultLinkOverride={vaultLinkOverride}
        profileHandle={profileHandle}
        isOwner={isOwner}
        onMediaPositionChange={onMediaPositionChange}
      />
    );
  }

  const feedClass = `esi-portfolio-feed esi-portfolio-feed--instagram esi-portfolio-feed--${feedContext}`;
  const isExplore = feedContext === "explore";

  return (
    <div className={feedClass} role="list">
      {moments.map((moment) => {
        const phase = chroniclePhaseForMoment(moment);
        const vaultHref = vaultLinkOverride ?? (moment.projectId ? `/projects/${moment.projectId}` : null);
        const itemHandle = moment.author?.handle ?? profileHandle;
        const displayName = moment.author?.displayName ?? profileDisplayName;
        const avatarUrl = moment.author?.avatarUrl ?? profileAvatarUrl;
        const isChronicle = Boolean(moment.projectId && isSyntheticProjectMoment(moment.id));

        return (
          <article
            key={moment.author ? `${moment.author.handle}-${moment.id}` : moment.id}
            className={`esi-ig-post esi-ig-post--${feedContext}`}
            role="listitem"
          >
            {isExplore && itemHandle ? (
              <header className="esi-ig-post__head">
                <Link href={`/u/${itemHandle}`} className="esi-ig-post__user">
                  <span className="esi-ig-post__avatar" aria-hidden>
                    {avatarUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={avatarUrl} alt="" />
                    ) : (
                      authorInitials(displayName ?? itemHandle)
                    )}
                  </span>
                  <span className="esi-ig-post__user-meta">
                    <span className="esi-ig-post__handle">@{itemHandle}</span>
                    {displayName ? (
                      <span className="esi-ig-post__name">{displayName}</span>
                    ) : null}
                  </span>
                </Link>
                <span className="esi-ig-post__badge">{kindLabel(moment.kind)}</span>
              </header>
            ) : (
              <div className="esi-ig-post__meta">
                <span className="esi-ig-post__badge">{kindLabel(moment.kind)}</span>
                <span className="esi-ig-post__meta-dot" aria-hidden>
                  ·
                </span>
                <span className="esi-ig-post__phase-label">{phase}</span>
                <time className="esi-ig-post__meta-time" dateTime={moment.createdAt}>
                  {formatWhen(moment.createdAt)}
                </time>
              </div>
            )}

            <div className={`esi-ig-post__media${isChronicle && isExplore ? " esi-ig-post__media--vault" : ""}`}>
              {isChronicle && isExplore ? (
                <PublicVaultMachineEmbed
                  projectId={moment.projectId!}
                  projectTitle={moment.projectTitle}
                />
              ) : isChronicle ? (
                <ChronicleTimelapse
                  projectId={moment.projectId!}
                  projectTitle={moment.projectTitle}
                  stateCount={moment.stateCount}
                  phase={phase}
                  feedMode
                />
              ) : moment.mediaUrl ? (
                moment.mediaKind === "video" ? (
                  <video
                    src={moment.mediaUrl}
                    className="esi-ig-post__visual"
                    muted
                    playsInline
                    controls
                    loop
                  />
                ) : (
                  <FramedImage
                    src={moment.mediaUrl}
                    objectPosition={moment.mediaObjectPosition ?? "50% 50%"}
                    editable={isOwner}
                    onPositionChange={(pos) => onMediaPositionChange?.(moment.id, pos)}
                    className="esi-ig-post__visual-wrap"
                  />
                )
              ) : (
                <div className="esi-ig-post__placeholder">
                  <span className="esi-ig-post__phase">{phase}</span>
                  {moment.projectTitle ? (
                    <strong className="esi-ig-post__placeholder-title">{moment.projectTitle}</strong>
                  ) : null}
                  <p className="esi-ig-post__placeholder-caption">{moment.caption}</p>
                </div>
              )}
            </div>

            <div className="esi-ig-post__actions">
              {vaultHref && !(isChronicle && isExplore) ? (
                <Link href={vaultHref} className="esi-ig-post__action">
                  Open vault
                </Link>
              ) : null}
              {isOwner && isChronicle ? (
                <Link href="/studio" className="esi-ig-post__action">
                  Time machine
                </Link>
              ) : null}
              {isExplore && itemHandle ? (
                <Link href={`/u/${itemHandle}`} className="esi-ig-post__action">
                  Profile
                </Link>
              ) : null}
              <button
                type="button"
                className="esi-ig-post__action"
                onClick={() => copyShareLink(itemHandle)}
              >
                Share
              </button>
            </div>

            <div className="esi-ig-post__body">
              {moment.stateCount != null && isChronicle ? (
                <p className="esi-ig-post__stat">
                  {moment.stateCount} version{moment.stateCount === 1 ? "" : "s"} · {phase}
                </p>
              ) : null}
              <p className="esi-ig-post__caption">
                {isExplore && itemHandle ? (
                  <>
                    <strong>@{itemHandle}</strong>{" "}
                  </>
                ) : null}
                {moment.caption}
              </p>
              {isExplore ? (
                <time className="esi-ig-post__time" dateTime={moment.createdAt}>
                  {relativeWhen(moment.createdAt)}
                </time>
              ) : null}
            </div>

            {onDelete && !isSyntheticProjectMoment(moment.id) ? (
              <button
                type="button"
                className="esi-ig-post__delete"
                onClick={() => onDelete(moment.id)}
              >
                Remove
              </button>
            ) : null}
          </article>
        );
      })}
    </div>
  );
}
