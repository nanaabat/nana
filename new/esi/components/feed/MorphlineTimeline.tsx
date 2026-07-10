"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import type { ProfileMoment } from "@/types/profile";
import {
  buildMorphlineThreads,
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
  profileHandle?: string;
  profileAvatarUrl?: string;
  vaultLinkOverride?: string;
  isOwner?: boolean;
  onDelete?: (id: string) => void;
  onMediaPositionChange?: (momentId: string, position: string) => void;
};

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
      <div className={`${className ?? ""} morpho-line__ph`}>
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

function ProcessRow({
  thread,
  expanded,
  activeId,
  onOpen,
  onSelectBead,
  isOwner,
}: {
  thread: MorphlineThread;
  expanded: boolean;
  activeId: string | null;
  onOpen: () => void;
  onSelectBead: (id: string) => void;
  isOwner: boolean;
}) {
  const beads = thread.events;

  return (
    <section
      className={`morpho-line__row morpho-line__row--a${thread.accentIndex}${expanded ? " is-open" : ""}`}
    >
      <header className="morpho-line__row-head">
        <button type="button" className="morpho-line__row-title" onClick={onOpen}>
          <span className="morpho-line__row-label">{thread.title}</span>
          <span className="morpho-line__row-count">{beads.length}</span>
        </button>
        <button type="button" className="morpho-line__row-toggle" onClick={onOpen}>
          {expanded ? "Close" : "Open"}
        </button>
      </header>

      {/* Horizontal linked media — line runs through the posts like a social strip */}
      <div className="morpho-line__strip" role="list">
        <div className="morpho-line__wire" aria-hidden />
        {beads.map((event) => (
          <button
            key={event.id}
            type="button"
            role="listitem"
            className={`morpho-line__bead${activeId === event.id ? " is-on" : ""}`}
            onClick={() => {
              onSelectBead(event.id);
              if (!expanded) onOpen();
            }}
            aria-label={event.caption || mediaKindLabel(event)}
          >
            <EventMedia event={event} className="morpho-line__bead-media" />
          </button>
        ))}
        {isOwner ? (
          <span className="morpho-line__bead morpho-line__bead--add" aria-hidden>
            <span>+</span>
          </span>
        ) : null}
      </div>
    </section>
  );
}

function DualGraph({
  thread,
  activeId,
  onSelect,
  vaultHref,
  isOwner,
  onDelete,
  onMediaPositionChange,
  onCollapse,
}: {
  thread: MorphlineThread;
  activeId: string | null;
  onSelect: (id: string) => void;
  vaultHref: string | null;
  isOwner: boolean;
  onDelete?: (id: string) => void;
  onMediaPositionChange?: (momentId: string, position: string) => void;
  onCollapse: () => void;
}) {
  const hasBehind = thread.behindEvents.length > 0;

  function renderLane(title: string, events: ProfileMoment[], soft: boolean) {
    return (
      <div className={`morpho-line__lane${soft ? " morpho-line__lane--soft" : ""}`}>
        <p className="morpho-line__lane-kicker">{title}</p>
        <ol className="morpho-line__lane-list">
          {events.map((event, index) => {
            const isLast = index === events.length - 1;
            const open = activeId === event.id;
            const isChronicle = Boolean(event.projectId && isSyntheticProjectMoment(event.id));
            return (
              <li key={event.id} className={`morpho-line__node${open ? " is-on" : ""}`}>
                <div className="morpho-line__spine" aria-hidden>
                  <span className="morpho-line__dot" />
                  {!isLast ? <span className="morpho-line__seg" /> : null}
                </div>
                <div className="morpho-line__node-body">
                  <p className="morpho-line__when">{relativeWhen(event.createdAt)}</p>
                  <button
                    type="button"
                    className="morpho-line__card"
                    onClick={() => onSelect(open ? "" : event.id)}
                  >
                    <EventMedia event={event} className="morpho-line__card-media" />
                    <span className="morpho-line__card-text">
                      <span className="morpho-line__card-title">
                        {event.caption?.split(/[.!?\n]/)[0]?.slice(0, 42) || mediaKindLabel(event)}
                      </span>
                      <span className="morpho-line__card-body">
                        {event.caption || "A moment on this line."}
                      </span>
                    </span>
                  </button>
                  {open ? (
                    <div className="morpho-line__focus">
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
                          className="morpho-line__focus-media"
                        />
                      ) : (
                        <EventMedia event={event} className="morpho-line__focus-media" controls />
                      )}
                      {onDelete && !isSyntheticProjectMoment(event.id) ? (
                        <button
                          type="button"
                          className="morpho-line__remove"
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

  return (
    <div className={`morpho-line__graph morpho-line__graph--a${thread.accentIndex}`}>
      <div className="morpho-line__graph-bar">
        <div>
          <p className="morpho-line__graph-kicker">Open line</p>
          <h3 className="morpho-line__graph-title">{thread.title}</h3>
        </div>
        <div className="morpho-line__graph-actions">
          {vaultHref ? (
            <Link href={vaultHref} className="morpho-line__graph-link">
              Full line
            </Link>
          ) : null}
          <button type="button" className="morpho-line__graph-close" onClick={onCollapse}>
            Collapse
          </button>
        </div>
      </div>

      <div className={`morpho-line__graph-grid${hasBehind ? " is-dual" : ""}`}>
        {renderLane("Process", thread.processEvents, false)}
        {hasBehind ? renderLane("Behind", thread.behindEvents, true) : null}
      </div>
      {!hasBehind ? (
        <p className="morpho-line__graph-empty-behind">
          Behind-the-scenes for this process land here — beside the work.
        </p>
      ) : null}
    </div>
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
  const [openId, setOpenId] = useState<string | null>(threads[0]?.id ?? null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const morphline = MORPHO_ACTIVITY_BY_ID.morphline;
  const openThread = threads.find((t) => t.id === openId) ?? null;

  if (threads.length === 0) {
    return (
      <div className="esi-feed__empty">
        <p className="esi-feed__empty-title">{emptyTitle}</p>
        <p className="esi-feed__empty-body">{emptyBody}</p>
      </div>
    );
  }

  return (
    <div className="morpho-line" aria-label={morphline.name}>
      {/* Stack of horizontal process strips — social, not a diagram */}
      <div className="morpho-line__rows">
        {threads.map((thread) => (
          <ProcessRow
            key={thread.id}
            thread={thread}
            expanded={openId === thread.id}
            activeId={openId === thread.id ? activeId : null}
            onOpen={() => {
              setOpenId((prev) => (prev === thread.id ? null : thread.id));
              setActiveId(null);
            }}
            onSelectBead={(id) => setActiveId(id)}
            isOwner={isOwner}
          />
        ))}
      </div>

      {openThread ? (
        <DualGraph
          thread={openThread}
          activeId={activeId}
          onSelect={(id) => setActiveId(id || null)}
          vaultHref={
            vaultLinkOverride ??
            (openThread.projectId ? `/projects/${openThread.projectId}` : null)
          }
          isOwner={isOwner}
          onDelete={onDelete}
          onMediaPositionChange={onMediaPositionChange}
          onCollapse={() => {
            setOpenId(null);
            setActiveId(null);
          }}
        />
      ) : null}
    </div>
  );
}
