"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import type { ProfileMoment } from "@/types/profile";
import {
  buildMorphlineThreads,
  mediaKindLabel,
  type MorphlineThread,
} from "@/lib/portfolio/build-morphline-threads";
import { III_VIEW_RATIOS } from "@/lib/copy/ii-i-ratios";
import { isSyntheticProjectMoment } from "@/lib/portfolio/build-public-feed";
import { ChronicleTimelapse } from "@/components/feed/ChronicleTimelapse";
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
  if (days < 1) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days}d ago`;
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function EventMedia({
  event,
  className,
  controls = false,
}: {
  event: ProfileMoment;
  className?: string;
  controls?: boolean;
}) {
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

/**
 * Full-bleed snap carousel — images slide; no link wires, no visible slider chrome.
 * Tiny mono marks show position without becoming a slider UI.
 */
function ViewCarousel({
  events,
  ratioCss,
  activeId,
  onActiveChange,
  label,
}: {
  events: ProfileMoment[];
  ratioCss: string;
  activeId: string | null;
  onActiveChange: (id: string) => void;
  label: string;
}) {
  const scrollerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el || !activeId) return;
    const slide = el.querySelector<HTMLElement>(`[data-slide-id="${activeId}"]`);
    if (!slide) return;
    el.scrollTo({ left: slide.offsetLeft, behavior: "smooth" });
  }, [activeId, events]);

  function onScroll() {
    const el = scrollerRef.current;
    if (!el || events.length === 0) return;
    const center = el.scrollLeft + el.clientWidth / 2;
    let best = events[0]!;
    let bestDist = Infinity;
    for (const event of events) {
      const node = el.querySelector<HTMLElement>(`[data-slide-id="${event.id}"]`);
      if (!node) continue;
      const mid = node.offsetLeft + node.clientWidth / 2;
      const dist = Math.abs(mid - center);
      if (dist < bestDist) {
        bestDist = dist;
        best = event;
      }
    }
    if (best.id !== activeId) onActiveChange(best.id);
  }

  if (events.length === 0) {
    return (
      <div className="iii-feed__slider-empty" style={{ aspectRatio: ratioCss }}>
        <p>Nothing in {label.toLowerCase()} yet</p>
      </div>
    );
  }

  return (
    <>
      <div
        ref={scrollerRef}
        className="iii-feed__slider"
        role="list"
        aria-label={label}
        onScroll={onScroll}
      >
        {events.map((event) => (
          <div
            key={event.id}
            data-slide-id={event.id}
            role="listitem"
            className={`iii-feed__slide${activeId === event.id ? " is-on" : ""}`}
            style={{ aspectRatio: ratioCss }}
          >
            <EventMedia event={event} className="iii-feed__slide-media" controls />
          </div>
        ))}
      </div>
      {events.length > 1 ? (
        <div className="iii-feed__marks" aria-hidden>
          {events.map((event) => (
            <button
              key={event.id}
              type="button"
              className={`iii-feed__mark${activeId === event.id ? " is-on" : ""}`}
              onClick={() => onActiveChange(event.id)}
              tabIndex={-1}
            />
          ))}
        </div>
      ) : (
        <div className="iii-feed__marks" aria-hidden />
      )}
    </>
  );
}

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
  const [lane, setLane] = useState<LaneMode>("process");
  const [focusId, setFocusId] = useState<string | null>(
    thread.processEvents[thread.processEvents.length - 1]?.id ??
      thread.events[thread.events.length - 1]?.id ??
      null,
  );
  const [openDetail, setOpenDetail] = useState(false);
  const lanePagerRef = useRef<HTMLDivElement>(null);

  const laneEvents = lane === "process" ? thread.processEvents : thread.behindEvents;
  const cover =
    laneEvents.find((e) => e.id === focusId) ??
    laneEvents[laneEvents.length - 1] ??
    thread.events[thread.events.length - 1];

  const viewCount =
    lane === "process" ? thread.processEvents.length : thread.behindEvents.length;
  const viewMeta =
    viewCount > 1
      ? `${viewCount} views · ${ratio.hint}`
      : viewCount === 1
        ? `1 view · ${ratio.hint}`
        : ratio.hint;

  function onLanePagerScroll() {
    const el = lanePagerRef.current;
    if (!el) return;
    const page = Math.round(el.scrollLeft / Math.max(el.clientWidth, 1));
    const next: LaneMode = page >= 1 ? "behind" : "process";
    if (next !== lane) {
      setLane(next);
      const list = next === "process" ? thread.processEvents : thread.behindEvents;
      const last = list[list.length - 1];
      if (last) setFocusId(last.id);
    }
  }

  function goLane(next: LaneMode) {
    setLane(next);
    const list = next === "process" ? thread.processEvents : thread.behindEvents;
    const last = list[list.length - 1];
    if (last) setFocusId(last.id);
    const el = lanePagerRef.current;
    if (!el) return;
    el.scrollTo({
      left: next === "behind" ? el.clientWidth : 0,
      behavior: "smooth",
    });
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
            <span className="iii-feed__process">{thread.title}</span>
          </div>
        </div>
        <time className="iii-feed__time" dateTime={thread.latestAt}>
          {relativeWhen(thread.latestAt)}
        </time>
      </header>

      <div className="iii-feed__lane-switch" role="tablist" aria-label="Process or behind">
        <button
          type="button"
          role="tab"
          aria-selected={lane === "process"}
          className={`iii-feed__lane-tab${lane === "process" ? " is-on" : ""}`}
          onClick={() => goLane("process")}
        >
          Process
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={lane === "behind"}
          className={`iii-feed__lane-tab${lane === "behind" ? " is-on" : ""}`}
          onClick={() => goLane("behind")}
        >
          Behind
        </button>
      </div>

      <div ref={lanePagerRef} className="iii-feed__lane-pager" onScroll={onLanePagerScroll}>
        <div className="iii-feed__lane-page">
          <ViewCarousel
            events={thread.processEvents}
            ratioCss={ratio.css}
            activeId={lane === "process" ? focusId : null}
            onActiveChange={setFocusId}
            label="Process"
          />
        </div>
        <div className="iii-feed__lane-page">
          <ViewCarousel
            events={thread.behindEvents}
            ratioCss={ratio.css}
            activeId={lane === "behind" ? focusId : null}
            onActiveChange={setFocusId}
            label="Behind"
          />
        </div>
      </div>

      <p className="iii-feed__meta">{viewMeta}</p>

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

      {cover?.caption ? (
        <p className="iii-feed__caption">
          {profileHandle ? <strong>@{profileHandle} </strong> : null}
          {cover.caption}
        </p>
      ) : null}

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
                    ) : event.mediaUrl && event.mediaKind !== "video" ? (
                      <FramedImage
                        src={event.mediaUrl}
                        objectPosition={event.mediaObjectPosition ?? "50% 50%"}
                        editable={isOwner}
                        onPositionChange={(pos) => onMediaPositionChange?.(event.id, pos)}
                        className="iii-feed__focus-media"
                      />
                    ) : (
                      <EventMedia event={event} className="iii-feed__focus-media" controls />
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
