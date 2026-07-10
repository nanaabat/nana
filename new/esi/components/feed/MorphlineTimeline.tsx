"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import type { ProfileMoment } from "@/types/profile";
import {
  buildMorphlineThreads,
  dayKey,
  mediaKindLabel,
  type MorphlineThread,
} from "@/lib/portfolio/build-morphline-threads";
import { isSyntheticProjectMoment } from "@/lib/portfolio/build-public-feed";
import { ChronicleTimelapse } from "@/components/feed/ChronicleTimelapse";
import { FramedImage } from "@/components/ui/ImageFrameEditor";
import { MORPHO_ACTIVITY_BY_ID } from "@/lib/copy/morpho";

type MorphlineTimelineProps = {
  moments: ProfileMoment[];
  emptyTitle: string;
  emptyBody: string;
  vaultLinkOverride?: string;
  isOwner?: boolean;
  onDelete?: (id: string) => void;
  onMediaPositionChange?: (momentId: string, position: string) => void;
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

function dayLabel(iso: string): string {
  const d = new Date(iso);
  const today = dayKey(new Date().toISOString());
  const key = dayKey(iso);
  if (key === today) return "Today";
  const y = new Date();
  y.setDate(y.getDate() - 1);
  if (key === dayKey(y.toISOString())) return "Yesterday";
  return d.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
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
      <div className={`${className ?? ""} morphline__media--empty`}>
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
      />
    );
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={event.mediaUrl} alt="" className={className} />;
}

function ChainBeads({
  events,
  accentIndex,
  activeId,
  onSelect,
}: {
  events: ProfileMoment[];
  accentIndex: number;
  activeId: string | null;
  onSelect: (id: string) => void;
}) {
  let lastDay = "";
  return (
    <ol className={`morphline__beads morphline__beads--accent-${accentIndex}`}>
      {events.map((event, index) => {
        const day = dayKey(event.createdAt);
        const showDay = day !== lastDay;
        lastDay = day;
        const isLast = index === events.length - 1;
        const prev = events[index - 1];
        const continuesSameDay = Boolean(prev && dayKey(prev.createdAt) === day);

        return (
          <li key={event.id} className="morphline__bead-wrap">
            {showDay ? <p className="morphline__day">{dayLabel(event.createdAt)}</p> : null}
            <div className="morphline__bead-row">
              <button
                type="button"
                className={`morphline__bead${activeId === event.id ? " is-active" : ""}`}
                onClick={() => onSelect(event.id)}
                aria-label={`${mediaKindLabel(event)}: ${event.caption || "moment"}`}
              >
                <EventMedia event={event} className="morphline__bead-media" />
                <span className="morphline__bead-kind">{mediaKindLabel(event)}</span>
              </button>
              {!isLast ? (
                <span
                  className={`morphline__bead-connector${continuesSameDay ? " is-same-day" : ""}`}
                  aria-hidden
                />
              ) : null}
            </div>
            <p className="morphline__bead-caption">{event.caption || "On the line"}</p>
            {continuesSameDay && showDay === false ? (
              <p className="morphline__bead-cont">Continues this line</p>
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}

function GraphLane({
  title,
  hint,
  events,
  activeId,
  onSelect,
  isOwner,
  onMediaPositionChange,
  onDelete,
}: {
  title: string;
  hint: string;
  events: ProfileMoment[];
  activeId: string | null;
  onSelect: (id: string) => void;
  isOwner: boolean;
  onMediaPositionChange?: (momentId: string, position: string) => void;
  onDelete?: (id: string) => void;
}) {
  if (events.length === 0) {
    return (
      <div className="morphline__lane morphline__lane--empty">
        <p className="morphline__lane-title">{title}</p>
        <p className="morphline__lane-hint">{hint}</p>
      </div>
    );
  }

  return (
    <div className="morphline__lane">
      <p className="morphline__lane-title">{title}</p>
      <p className="morphline__lane-hint">{hint}</p>
      <ol className="morphline__lane-list">
        {events.map((event, index) => {
          const isLast = index === events.length - 1;
          const isOpen = activeId === event.id;
          const isChronicle = Boolean(event.projectId && isSyntheticProjectMoment(event.id));
          return (
            <li key={event.id} className={`morphline__lane-node${isOpen ? " is-open" : ""}`}>
              <div className="morphline__lane-spine" aria-hidden>
                <span className="morphline__lane-dot" />
                {!isLast ? <span className="morphline__lane-link" /> : null}
              </div>
              <div className="morphline__lane-body">
                <button
                  type="button"
                  className="morphline__lane-event"
                  onClick={() => onSelect(isOpen ? "" : event.id)}
                  aria-expanded={isOpen}
                >
                  <EventMedia event={event} className="morphline__lane-thumb" />
                  <span className="morphline__lane-meta">
                    <span className="morphline__lane-when">{relativeWhen(event.createdAt)}</span>
                    <span className="morphline__lane-cap">{event.caption || mediaKindLabel(event)}</span>
                  </span>
                </button>
                {isOpen ? (
                  <div className="morphline__lane-detail">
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
                        className="morphline__media-wrap"
                      />
                    ) : (
                      <EventMedia event={event} className="morphline__media" controls />
                    )}
                    <p className="morphline__detail-caption">{event.caption}</p>
                    <time className="morphline__detail-time" dateTime={event.createdAt}>
                      {formatWhen(event.createdAt)}
                    </time>
                    {!isLast ? (
                      <p className="morphline__continues">
                        Continues → {events[index + 1]?.caption.slice(0, 42) || "next on this line"}
                      </p>
                    ) : (
                      <p className="morphline__continues morphline__continues--end">
                        End of this line — for now
                      </p>
                    )}
                    {onDelete && !isSyntheticProjectMoment(event.id) ? (
                      <button
                        type="button"
                        className="morphline__remove"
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

function ThreadBlock({
  thread,
  expanded,
  onToggle,
  activeEventId,
  setActiveEventId,
  vaultLinkOverride,
  isOwner,
  onDelete,
  onMediaPositionChange,
}: {
  thread: MorphlineThread;
  expanded: boolean;
  onToggle: () => void;
  activeEventId: string | null;
  setActiveEventId: (id: string | null) => void;
  vaultLinkOverride?: string;
  isOwner: boolean;
  onDelete?: (id: string) => void;
  onMediaPositionChange?: (momentId: string, position: string) => void;
}) {
  const vaultHref =
    vaultLinkOverride ?? (thread.projectId ? `/projects/${thread.projectId}` : null);
  const hasGraph = thread.behindEvents.length > 0;

  return (
    <article
      className={`morphline__thread morphline__thread--accent-${thread.accentIndex}${expanded ? " is-expanded" : ""}`}
    >
      <header className="morphline__thread-head">
        <div className="morphline__thread-titles">
          <h3 className="morphline__thread-title">{thread.title}</h3>
          <p className="morphline__thread-meta">
            {thread.events.length} linked · process {thread.processEvents.length}
            {thread.behindEvents.length > 0 ? ` · behind ${thread.behindEvents.length}` : ""}
            {vaultHref ? (
              <>
                {" · "}
                <Link href={vaultHref} className="morphline__thread-link">
                  Open line
                </Link>
              </>
            ) : null}
          </p>
        </div>
        <button type="button" className="morphline__expand" onClick={onToggle}>
          {expanded ? "Collapse" : hasGraph ? "Open graph" : "Open line"}
        </button>
      </header>

      {/* Media-first linked list — Project A stays on this chain even if Project B posted same day */}
      <ChainBeads
        events={thread.events}
        accentIndex={thread.accentIndex}
        activeId={activeEventId}
        onSelect={(id) => {
          setActiveEventId(id);
          if (!expanded) onToggle();
        }}
      />

      {expanded ? (
        <div className={`morphline__graph${hasGraph ? " morphline__graph--dual" : ""}`}>
          <GraphLane
            title="Process"
            hint="The work as it becomes — images, sketches, drawings, video, anything on the line."
            events={thread.processEvents}
            activeId={activeEventId}
            onSelect={(id) => setActiveEventId(id || null)}
            isOwner={isOwner}
            onMediaPositionChange={onMediaPositionChange}
            onDelete={onDelete}
          />
          {hasGraph ? (
            <GraphLane
              title="Behind"
              hint="How they got there — the side of the person next to the process."
              events={thread.behindEvents}
              activeId={activeEventId}
              onSelect={(id) => setActiveEventId(id || null)}
              isOwner={isOwner}
              onMediaPositionChange={onMediaPositionChange}
              onDelete={onDelete}
            />
          ) : null}
        </div>
      ) : null}
    </article>
  );
}

export function MorphlineTimeline({
  moments,
  emptyTitle,
  emptyBody,
  vaultLinkOverride,
  isOwner = false,
  onDelete,
  onMediaPositionChange,
}: MorphlineTimelineProps) {
  const threads = useMemo(() => buildMorphlineThreads(moments), [moments]);
  const [expandedId, setExpandedId] = useState<string | null>(threads[0]?.id ?? null);
  const [activeEventId, setActiveEventId] = useState<string | null>(null);
  const morphline = MORPHO_ACTIVITY_BY_ID.morphline;

  if (threads.length === 0) {
    return (
      <div className="esi-feed__empty">
        <p className="esi-feed__empty-title">{emptyTitle}</p>
        <p className="esi-feed__empty-body">{emptyBody}</p>
      </div>
    );
  }

  return (
    <div className="morphline" aria-label={morphline.name}>
      <p className="morphline__legend">
        Each process is its own linked list. Post Project A, then B the same day — they stay separate.
        Post A again later, and it continues A.
      </p>

      {threads.map((thread) => (
        <ThreadBlock
          key={thread.id}
          thread={thread}
          expanded={expandedId === thread.id}
          onToggle={() =>
            setExpandedId((prev) => (prev === thread.id ? null : thread.id))
          }
          activeEventId={expandedId === thread.id ? activeEventId : null}
          setActiveEventId={setActiveEventId}
          vaultLinkOverride={vaultLinkOverride}
          isOwner={isOwner}
          onDelete={onDelete}
          onMediaPositionChange={onMediaPositionChange}
        />
      ))}
    </div>
  );
}
