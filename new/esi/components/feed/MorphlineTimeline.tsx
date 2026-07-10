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
      <div className={`${className ?? ""} morpho-pub__ph`}>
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
 * Public Morphline — process strips first (the model you described).
 * Not an Instagram feed clone. Open a strip → Process | Behind.
 */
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
  const [openId, setOpenId] = useState<string | null>(null);
  const [focusId, setFocusId] = useState<string | null>(null);
  const morphline = MORPHO_ACTIVITY_BY_ID.morphline;
  const open = threads.find((t) => t.id === openId) ?? null;

  if (threads.length === 0) {
    return (
      <div className="esi-feed__empty">
        <p className="esi-feed__empty-title">{emptyTitle}</p>
        <p className="esi-feed__empty-body">{emptyBody}</p>
      </div>
    );
  }

  return (
    <div className="morpho-pub" aria-label={morphline.name}>
      <div className="morpho-pub__strips">
        {threads.map((thread) => (
          <ProcessStrip
            key={thread.id}
            thread={thread}
            isOpen={openId === thread.id}
            focusId={openId === thread.id ? focusId : null}
            isOwner={isOwner}
            onToggle={() => {
              setOpenId((prev) => (prev === thread.id ? null : thread.id));
              setFocusId(null);
            }}
            onFocus={(id) => {
              setOpenId(thread.id);
              setFocusId(id);
            }}
          />
        ))}
      </div>

      {open ? (
        <ProcessBehind
          thread={open}
          focusId={focusId}
          onFocus={setFocusId}
          onClose={() => {
            setOpenId(null);
            setFocusId(null);
          }}
          vaultHref={
            vaultLinkOverride ?? (open.projectId ? `/projects/${open.projectId}` : null)
          }
          isOwner={isOwner}
          onDelete={onDelete}
          onMediaPositionChange={onMediaPositionChange}
        />
      ) : null}
    </div>
  );
}

function ProcessStrip({
  thread,
  isOpen,
  focusId,
  isOwner,
  onToggle,
  onFocus,
}: {
  thread: MorphlineThread;
  isOpen: boolean;
  focusId: string | null;
  isOwner: boolean;
  onToggle: () => void;
  onFocus: (id: string) => void;
}) {
  return (
    <section
      className={`morpho-pub__strip morpho-pub__strip--a${thread.accentIndex}${isOpen ? " is-open" : ""}`}
    >
      <header className="morpho-pub__strip-head">
        <button type="button" className="morpho-pub__strip-name" onClick={onToggle}>
          {thread.title}
        </button>
        <button type="button" className="morpho-pub__strip-open" onClick={onToggle}>
          {isOpen ? "Close" : "Open"}
        </button>
      </header>

      <div className="morpho-pub__rail" role="list">
        <div className="morpho-pub__wire" aria-hidden />
        {thread.events.map((event) => (
          <button
            key={event.id}
            type="button"
            role="listitem"
            className={`morpho-pub__shot${focusId === event.id ? " is-on" : ""}`}
            onClick={() => onFocus(event.id)}
            aria-label={event.caption || mediaKindLabel(event)}
          >
            <EventMedia event={event} className="morpho-pub__shot-media" />
          </button>
        ))}
        {isOwner ? (
          <span className="morpho-pub__shot morpho-pub__shot--add" aria-hidden>
            +
          </span>
        ) : null}
      </div>
    </section>
  );
}

function ProcessBehind({
  thread,
  focusId,
  onFocus,
  onClose,
  vaultHref,
  isOwner,
  onDelete,
  onMediaPositionChange,
}: {
  thread: MorphlineThread;
  focusId: string | null;
  onFocus: (id: string | null) => void;
  onClose: () => void;
  vaultHref: string | null;
  isOwner: boolean;
  onDelete?: (id: string) => void;
  onMediaPositionChange?: (momentId: string, position: string) => void;
}) {
  const hasBehind = thread.behindEvents.length > 0;

  function lane(title: string, events: ProfileMoment[], soft?: boolean) {
    if (events.length === 0) return null;
    return (
      <div className={`morpho-pub__lane${soft ? " is-soft" : ""}`}>
        <p className="morpho-pub__lane-title">{title}</p>
        <ol className="morpho-pub__lane-list">
          {events.map((event, i) => {
            const last = i === events.length - 1;
            const on = focusId === event.id;
            const isChronicle = Boolean(event.projectId && isSyntheticProjectMoment(event.id));
            return (
              <li key={event.id} className={`morpho-pub__step${on ? " is-on" : ""}`}>
                <div className="morpho-pub__spine" aria-hidden>
                  <span className="morpho-pub__dot" />
                  {!last ? <span className="morpho-pub__seg" /> : null}
                </div>
                <div className="morpho-pub__step-body">
                  <p className="morpho-pub__when">{relativeWhen(event.createdAt)}</p>
                  <button
                    type="button"
                    className="morpho-pub__card"
                    onClick={() => onFocus(on ? null : event.id)}
                  >
                    <EventMedia event={event} className="morpho-pub__card-media" />
                    <span className="morpho-pub__card-copy">
                      <span className="morpho-pub__card-title">
                        {event.caption?.split(/[.!?\n]/)[0]?.slice(0, 48) || mediaKindLabel(event)}
                      </span>
                      <span className="morpho-pub__card-text">
                        {event.caption || "A moment on this line."}
                      </span>
                    </span>
                  </button>
                  {on ? (
                    <div className="morpho-pub__focus">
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
                          className="morpho-pub__focus-media"
                        />
                      ) : (
                        <EventMedia event={event} className="morpho-pub__focus-media" controls />
                      )}
                      {onDelete && !isSyntheticProjectMoment(event.id) ? (
                        <button
                          type="button"
                          className="morpho-pub__remove"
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
    <div className={`morpho-pub__stage morpho-pub__stage--a${thread.accentIndex}`}>
      <div className="morpho-pub__stage-bar">
        <h3 className="morpho-pub__stage-title">{thread.title}</h3>
        <div className="morpho-pub__stage-actions">
          {vaultHref ? (
            <Link href={vaultHref} className="morpho-pub__stage-link">
              Full line
            </Link>
          ) : null}
          <button type="button" className="morpho-pub__stage-link" onClick={onClose}>
            Close
          </button>
        </div>
      </div>

      <div className={`morpho-pub__dual${hasBehind ? " is-dual" : ""}`}>
        {lane("Process", thread.processEvents)}
        {hasBehind ? lane("Behind", thread.behindEvents, true) : null}
      </div>
      {!hasBehind ? (
        <p className="morpho-pub__behind-hint">
          Behind-the-scenes for this process sit here — next to the work.
        </p>
      ) : null}
    </div>
  );
}
