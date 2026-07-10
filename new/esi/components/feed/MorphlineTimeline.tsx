"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import type { ProfileMoment } from "@/types/profile";
import {
  buildMorphlineThreads,
  mediaKindLabel,
  type MorphlineThread,
} from "@/lib/portfolio/build-morphline-threads";
import { III_VIEW_RATIOS, processThumbBox } from "@/lib/copy/ii-i-ratios";
import { isSyntheticProjectMoment } from "@/lib/portfolio/build-public-feed";
import { ChronicleTimelapse } from "@/components/feed/ChronicleTimelapse";
import { PdfBooklet } from "@/components/feed/PdfBooklet";
import { FramedImage } from "@/components/ui/ImageFrameEditor";
import { MORPHO_BRAND } from "@/lib/copy/morpho";

type MorphlineTimelineProps = {
  moments: ProfileMoment[];
  emptyTitle: string;
  emptyBody: string;
  profileHandle?: string;
  profileAvatarUrl?: string;
  vaultLinkOverride?: string;
  isOwner?: boolean;
  onDelete?: (id: string) => void;
  onMediaPositionChange?: (momentId: string, position: string) => void;
};

type LaneMode = "process" | "behind";

function relativeWhen(iso: string): string {
  const d = new Date(iso);
  const diff = Date.now() - d.getTime();
  const days = Math.floor(diff / 86400000);
  if (days < 1) {
    const hours = Math.max(1, Math.floor(diff / 3600000));
    return `${hours}h ago`;
  }
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days}d ago`;
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

/** Stable decorative social counts until real engagement lands. */
function demoCounts(seed: string): { likes: number; comments: number } {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return { likes: 40 + (h % 80), comments: 2 + (h % 12) };
}

function EventMedia({
  event,
  className,
  controls = false,
  aspectRatio,
  thumb = false,
}: {
  event: ProfileMoment;
  className?: string;
  controls?: boolean;
  aspectRatio?: string;
  thumb?: boolean;
}) {
  if (event.mediaKind === "pdf" || (event.bookletPages && event.bookletPages.length > 0)) {
    if (thumb) {
      const cover = event.bookletPages?.[0];
      if (cover) {
        // eslint-disable-next-line @next/next/no-img-element
        return <img src={cover} alt="" className={className} />;
      }
      return (
        <div className={`${className ?? ""} iii-feed__ph`}>
          <span>PDF</span>
        </div>
      );
    }
    return (
      <PdfBooklet
        src={event.mediaUrl}
        pages={event.bookletPages}
        aspectRatio={aspectRatio}
        className={className}
        pageCountHint={event.bookletPages?.length || 6}
      />
    );
  }
  if (!event.mediaUrl) {
    return (
      <div className={`${className ?? ""} iii-feed__ph`}>
        <span>{mediaKindLabel(event)}</span>
      </div>
    );
  }
  if (event.mediaKind === "video") {
    return (
      <video
        src={event.mediaUrl}
        className={className}
        muted={!controls}
        playsInline
        controls={controls}
        loop
      />
    );
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={event.mediaUrl} alt="" className={className} />;
}

function isChronicleCover(event: ProfileMoment | undefined): boolean {
  if (!event) return false;
  return Boolean(event.projectId && isSyntheticProjectMoment(event.id));
}

function HeroMedia({
  cover,
  thread,
  ratioCss,
}: {
  cover: ProfileMoment | undefined;
  thread: MorphlineThread;
  ratioCss: string;
}) {
  // Published time machine fills the locked hero when this process is a public vault
  if (isChronicleCover(cover) && cover?.projectId) {
    return (
      <ChronicleTimelapse
        projectId={cover.projectId}
        projectTitle={cover.projectTitle ?? thread.title}
        stateCount={cover.stateCount}
        feedMode
      />
    );
  }
  if (
    cover &&
    !cover.mediaUrl &&
    !(cover.bookletPages && cover.bookletPages.length) &&
    thread.projectId &&
    (cover.kind === "project" || isSyntheticProjectMoment(cover.id))
  ) {
    return (
      <ChronicleTimelapse
        projectId={thread.projectId}
        projectTitle={thread.title}
        stateCount={cover.stateCount}
        feedMode
      />
    );
  }
  if (cover) {
    return <EventMedia event={cover} className="iii-feed__hero-media" controls aspectRatio={ratioCss} />;
  }
  if (thread.projectId) {
    return (
      <ChronicleTimelapse
        projectId={thread.projectId}
        projectTitle={thread.title}
        feedMode
      />
    );
  }
  return <div className="iii-feed__ph iii-feed__hero-media"><span>Process</span></div>;
}

/**
 * II.I process card — matches the liked feed pattern:
 * big locked-ratio hero, PROCESS strip with vertical dots (Process↔Behind)
 * and linked square thumbs, then social actions.
 */
function ProcessCard({
  thread,
  profileHandle,
  profileAvatarUrl,
  vaultHref,
  isOwner,
  onDelete,
  onMediaPositionChange,
}: {
  thread: MorphlineThread;
  profileHandle?: string;
  profileAvatarUrl?: string;
  vaultHref: string | null;
  isOwner: boolean;
  onDelete?: (id: string) => void;
  onMediaPositionChange?: (momentId: string, position: string) => void;
}) {
  const ratio = III_VIEW_RATIOS[thread.viewRatio];
  const thumb = processThumbBox(thread.viewRatio);
  const [lane, setLane] = useState<LaneMode>("process");
  const [focusId, setFocusId] = useState<string | null>(
    thread.processEvents[thread.processEvents.length - 1]?.id ??
      thread.events[thread.events.length - 1]?.id ??
      null,
  );
  const [openDetail, setOpenDetail] = useState(false);
  const [saved, setSaved] = useState(false);
  const [liked, setLiked] = useState(false);

  const laneEvents = lane === "process" ? thread.processEvents : thread.behindEvents;
  const cover =
    laneEvents.find((e) => e.id === focusId) ??
    laneEvents[laneEvents.length - 1] ??
    thread.events[thread.events.length - 1];

  const counts = demoCounts(thread.id);
  const likeCount = counts.likes + (liked ? 1 : 0);
  const activeIndex = Math.max(
    0,
    laneEvents.findIndex((e) => e.id === focusId),
  );

  function selectLane(next: LaneMode) {
    setLane(next);
    const list = next === "process" ? thread.processEvents : thread.behindEvents;
    const last = list[list.length - 1];
    if (last) setFocusId(last.id);
  }

  function onHeroSwipe(direction: "prev" | "next") {
    if (laneEvents.length < 2) return;
    const i = activeIndex < 0 ? laneEvents.length - 1 : activeIndex;
    const next =
      direction === "next"
        ? laneEvents[(i + 1) % laneEvents.length]
        : laneEvents[(i - 1 + laneEvents.length) % laneEvents.length];
    if (next) setFocusId(next.id);
  }

  return (
    <article className="iii-feed__card">
      <header className="iii-feed__head">
        <div className="iii-feed__who">
          <span className="iii-feed__avatar" aria-hidden>
            {profileAvatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={profileAvatarUrl} alt="" />
            ) : (
              (profileHandle ?? "?").slice(0, 1).toUpperCase()
            )}
          </span>
          <div className="iii-feed__who-text">
            {profileHandle ? <span className="iii-feed__handle">@{profileHandle}</span> : null}
            <span className="iii-feed__time-inline">{relativeWhen(thread.latestAt)}</span>
          </div>
        </div>
        <button type="button" className="iii-feed__menu" aria-label="More" onClick={() => setOpenDetail((v) => !v)}>
          ···
        </button>
      </header>

      {/* Big view — locked IG ratio; image / video / PDF booklet / published time machine */}
      <div
        className="iii-feed__hero"
        style={{ aspectRatio: ratio.css }}
        data-iii-ratio={ratio.id}
        onClick={(e) => {
          if (cover?.mediaKind === "pdf" || cover?.bookletPages?.length) return;
          if (isChronicleCover(cover)) return;
          const rect = e.currentTarget.getBoundingClientRect();
          const x = e.clientX - rect.left;
          onHeroSwipe(x > rect.width / 2 ? "next" : "prev");
        }}
        role="img"
        aria-label={`${lane === "process" ? "Process" : "Behind"} · ${ratio.hint}`}
      >
        <HeroMedia cover={cover} thread={thread} ratioCss={ratio.css} />
      </div>

      {/* PROCESS strip — vertical dots switch Process↔Behind; thumbs are the story */}
      <div className="iii-feed__process-block">
        <button
          type="button"
          className="iii-feed__process-kicker"
          onClick={() => selectLane(lane === "process" ? "behind" : "process")}
          aria-label={
            lane === "process" ? "Process — tap to show behind" : "Behind — tap to show process"
          }
        >
          {lane === "process" ? "Process" : "Behind"}
        </button>

        <div className="iii-feed__process-row">
          {/* Vertical dots track the active view — same story as the strip */}
          <div className="iii-feed__vrail" role="tablist" aria-label="Views in this lane">
            {(laneEvents.length > 0 ? laneEvents : [null, null]).map((event, i, arr) => (
              <div key={event?.id ?? `empty-${i}`} className="iii-feed__vrail-step">
                <button
                  type="button"
                  role="tab"
                  aria-selected={event ? focusId === event.id : false}
                  className={`iii-feed__vdot${event && focusId === event.id ? " is-on" : ""}`}
                  onClick={() => {
                    if (event) setFocusId(event.id);
                    else selectLane(i === 0 ? "process" : "behind");
                  }}
                />
                {i < arr.length - 1 ? <span className="iii-feed__vline" aria-hidden /> : null}
              </div>
            ))}
          </div>

          <div className="iii-feed__strip" role="list" aria-label={lane === "process" ? "Process" : "Behind"}>
            {laneEvents.length === 0 ? (
              <p className="iii-feed__strip-empty">Nothing here yet</p>
            ) : (
              laneEvents.map((event, i) => {
                const last = i === laneEvents.length - 1;
                const on = focusId === event.id;
                return (
                  <div key={event.id} className="iii-feed__strip-item" role="listitem">
                    <button
                      type="button"
                      className={`iii-feed__thumb${on ? " is-on" : ""}`}
                      style={{
                        width: `${thumb.widthRem}rem`,
                        height: `${thumb.heightRem}rem`,
                        aspectRatio: thumb.css,
                      }}
                      onClick={() => setFocusId(event.id)}
                    >
                      <EventMedia event={event} className="iii-feed__thumb-media" thumb />
                    </button>
                    {!last ? <span className="iii-feed__link" aria-hidden /> : null}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      <div className="iii-feed__social">
        <button
          type="button"
          className={`iii-feed__social-btn${liked ? " is-on" : ""}`}
          onClick={() => setLiked((v) => !v)}
          aria-label="Like"
        >
          <HeartIcon filled={liked} />
          <span>{likeCount}</span>
        </button>
        <button type="button" className="iii-feed__social-btn" aria-label="Comments">
          <CommentIcon />
          <span>{counts.comments}</span>
        </button>
        <button
          type="button"
          className={`iii-feed__social-btn iii-feed__social-btn--end${saved ? " is-on" : ""}`}
          onClick={() => setSaved((v) => !v)}
          aria-label="Save"
        >
          <BookmarkIcon filled={saved} />
        </button>
      </div>

      {cover?.caption ? (
        <p className="iii-feed__caption">
          {profileHandle ? <strong>@{profileHandle} </strong> : null}
          {cover.caption}
        </p>
      ) : null}

      <div className="iii-feed__actions">
        <button type="button" className="iii-feed__action" onClick={() => setOpenDetail((v) => !v)}>
          {openDetail ? "Close timeline" : "Trace timeline"}
        </button>
        {vaultHref ? (
          <Link href={vaultHref} className="iii-feed__action iii-feed__action--ghost">
            Full line
          </Link>
        ) : null}
      </div>

      {openDetail ? (
        <TimelineRail
          events={laneEvents}
          focusId={focusId}
          onFocus={setFocusId}
          laneLabel={lane === "process" ? "Process" : "Behind"}
          isOwner={isOwner}
          onDelete={onDelete}
          onMediaPositionChange={onMediaPositionChange}
          ratioCss={ratio.css}
        />
      ) : null}
    </article>
  );
}

function HeartIcon({ filled }: { filled: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden>
      <path
        d="M12 21s-6.5-4.35-9.2-8.1C1.1 10.7 1.4 7.4 3.8 5.7c2-1.4 4.6-.9 6 1 1.4-1.9 4-2.4 6-1 2.4 1.7 2.7 5 1 7.2C18.5 16.65 12 21 12 21z"
        fill={filled ? "currentColor" : "none"}
        stroke="currentColor"
        strokeWidth="1.6"
      />
    </svg>
  );
}

function CommentIcon() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden>
      <path
        d="M5 5h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H9l-5 4v-4H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
      />
    </svg>
  );
}

function BookmarkIcon({ filled }: { filled: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden>
      <path
        d="M7 4h10a1 1 0 0 1 1 1v15l-6-3.5L6 20V5a1 1 0 0 1 1-1z"
        fill={filled ? "currentColor" : "none"}
        stroke="currentColor"
        strokeWidth="1.6"
      />
    </svg>
  );
}

function TimelineRail({
  events,
  focusId,
  onFocus,
  laneLabel,
  isOwner,
  onDelete,
  onMediaPositionChange,
  ratioCss,
}: {
  events: ProfileMoment[];
  focusId: string | null;
  onFocus: (id: string) => void;
  laneLabel: string;
  isOwner: boolean;
  onDelete?: (id: string) => void;
  onMediaPositionChange?: (momentId: string, position: string) => void;
  ratioCss: string;
}) {
  if (events.length === 0) {
    return <p className="iii-feed__hint">Nothing in {laneLabel.toLowerCase()} yet.</p>;
  }

  return (
    <div className="iii-feed__timeline">
      <p className="iii-feed__timeline-kicker">{laneLabel}</p>
      <ol className="iii-feed__timeline-list">
        {events.map((event, i) => {
          const last = i === events.length - 1;
          const on = focusId === event.id;
          const isChronicle = Boolean(event.projectId && isSyntheticProjectMoment(event.id));
          return (
            <li key={event.id} className={`iii-feed__step${on ? " is-on" : ""}`}>
              <div className="iii-feed__spine" aria-hidden>
                <span className="iii-feed__dot" />
                {!last ? <span className="iii-feed__seg" /> : null}
              </div>
              <div className="iii-feed__step-body">
                <p className="iii-feed__when">{relativeWhen(event.createdAt)}</p>
                <button type="button" className="iii-feed__mini" onClick={() => onFocus(event.id)}>
                  <span className="iii-feed__mini-frame" style={{ aspectRatio: ratioCss }}>
                    <EventMedia event={event} className="iii-feed__mini-media" />
                  </span>
                  <span className="iii-feed__mini-copy">
                    <span className="iii-feed__mini-title">
                      {event.caption?.split(/[.!?\n]/)[0]?.slice(0, 40) || mediaKindLabel(event)}
                    </span>
                    <span className="iii-feed__mini-text">{event.caption || "On this line."}</span>
                  </span>
                </button>
                {on ? (
                  <div className="iii-feed__focus" style={{ aspectRatio: ratioCss }}>
                    {isChronicle && event.projectId ? (
                      <ChronicleTimelapse
                        projectId={event.projectId}
                        projectTitle={event.projectTitle}
                        stateCount={event.stateCount}
                        feedMode
                      />
                    ) : event.mediaKind === "pdf" || (event.bookletPages && event.bookletPages.length > 0) ? (
                      <PdfBooklet
                        src={event.mediaUrl}
                        pages={event.bookletPages}
                        aspectRatio={ratioCss}
                        pageCountHint={event.bookletPages?.length || 6}
                      />
                    ) : event.mediaUrl && event.mediaKind !== "video" ? (
                      <FramedImage
                        src={event.mediaUrl}
                        objectPosition={event.mediaObjectPosition ?? "50% 50%"}
                        editable={isOwner}
                        onPositionChange={(pos) => onMediaPositionChange?.(event.id, pos)}
                        className="iii-feed__focus-media"
                      />
                    ) : (
                      <EventMedia event={event} className="iii-feed__focus-media" controls aspectRatio={ratioCss} />
                    )}
                    {onDelete && !isSyntheticProjectMoment(event.id) ? (
                      <button
                        type="button"
                        className="iii-feed__remove"
                        onClick={() => onDelete(event.id)}
                      >
                        Remove
                      </button>
                    ) : null}
                  </div>
                ) : null}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

export function MorphlineTimeline({
  moments,
  emptyTitle,
  emptyBody,
  profileHandle,
  profileAvatarUrl,
  vaultLinkOverride,
  isOwner = false,
  onDelete,
  onMediaPositionChange,
}: MorphlineTimelineProps) {
  const threads = useMemo(() => buildMorphlineThreads(moments), [moments]);

  if (threads.length === 0) {
    return (
      <div className="iii-feed__empty">
        <p className="iii-feed__empty-title">{emptyTitle}</p>
        <p className="iii-feed__empty-body">{emptyBody}</p>
      </div>
    );
  }

  return (
    <div className="iii-feed" aria-label={`${MORPHO_BRAND.app} Morphline`}>
      {threads.map((thread) => (
        <ProcessCard
          key={thread.id}
          thread={thread}
          profileHandle={profileHandle}
          profileAvatarUrl={profileAvatarUrl}
          vaultHref={
            vaultLinkOverride ?? (thread.projectId ? `/projects/${thread.projectId}` : null)
          }
          isOwner={isOwner}
          onDelete={onDelete}
          onMediaPositionChange={onMediaPositionChange}
        />
      ))}
    </div>
  );
}
