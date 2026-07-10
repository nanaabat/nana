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
import { MORPHO_ACTIVITY_BY_ID, MORPHO_BRAND } from "@/lib/copy/morpho";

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
 * II.I public feed — you scroll processes (not single IG posts).
 * Each feed card = one linked process strip. Open → Process | Behind.
 */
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
  const [openId, setOpenId] = useState<string | null>(null);
  const [focusId, setFocusId] = useState<string | null>(null);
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
    <div className="iii-feed" aria-label={`${MORPHO_BRAND.app} ${morphline.name}`}>
      {threads.map((thread) => {
        const isOpen = openId === thread.id;
        const vaultHref =
          vaultLinkOverride ?? (thread.projectId ? `/projects/${thread.projectId}` : null);
        const cover = thread.events[thread.events.length - 1];

        return (
          <article
            key={thread.id}
            className={`iii-feed__card iii-feed__card--a${thread.accentIndex}${isOpen ? " is-open" : ""}`}
          >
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
                  {profileHandle ? (
                    <span className="iii-feed__handle">@{profileHandle}</span>
                  ) : null}
                  <span className="iii-feed__process">{thread.title}</span>
                </div>
              </div>
              <time className="iii-feed__time" dateTime={thread.latestAt}>
                {relativeWhen(thread.latestAt)}
              </time>
            </header>

            {/* Hero cover from latest moment — social entry into the process */}
            {cover ? (
              <button
                type="button"
                className="iii-feed__cover"
                onClick={() => {
                  setOpenId(thread.id);
                  setFocusId(cover.id);
                }}
              >
                <EventMedia event={cover} className="iii-feed__cover-media" />
                <span className="iii-feed__cover-fade" aria-hidden />
                <span className="iii-feed__cover-meta">
                  {thread.events.length} linked
                </span>
              </button>
            ) : null}

            {/* The linked strip — this is the II.I feed unit */}
            <div className="iii-feed__strip" role="list">
              <div className="iii-feed__wire" aria-hidden />
              {thread.events.map((event) => (
                <button
                  key={event.id}
                  type="button"
                  role="listitem"
                  className={`iii-feed__bead${isOpen && focusId === event.id ? " is-on" : ""}`}
                  onClick={() => {
                    setOpenId(thread.id);
                    setFocusId(event.id);
                  }}
                  aria-label={event.caption || mediaKindLabel(event)}
                >
                  <EventMedia event={event} className="iii-feed__bead-media" />
                </button>
              ))}
              {isOwner ? (
                <span className="iii-feed__bead iii-feed__bead--add" aria-hidden>
                  +
                </span>
              ) : null}
            </div>

            <div className="iii-feed__actions">
              <button
                type="button"
                className="iii-feed__action"
                onClick={() => {
                  setOpenId(isOpen ? null : thread.id);
                  if (isOpen) setFocusId(null);
                }}
              >
                {isOpen ? "Close process" : "Open process"}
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

            {isOpen ? (
              <ProcessBehindPanel
                thread={thread}
                focusId={focusId}
                onFocus={setFocusId}
                isOwner={isOwner}
                onDelete={onDelete}
                onMediaPositionChange={onMediaPositionChange}
              />
            ) : null}
          </article>
        );
      })}
    </div>
  );
}

function ProcessBehindPanel({
  thread,
  focusId,
  onFocus,
  isOwner,
  onDelete,
  onMediaPositionChange,
}: {
  thread: MorphlineThread;
  focusId: string | null;
  onFocus: (id: string | null) => void;
  isOwner: boolean;
  onDelete?: (id: string) => void;
  onMediaPositionChange?: (momentId: string, position: string) => void;
}) {
  const hasBehind = thread.behindEvents.length > 0;

  function lane(title: string, events: ProfileMoment[], soft?: boolean) {
    if (events.length === 0) return null;
    return (
      <div className={`iii-feed__lane${soft ? " is-soft" : ""}`}>
        <p className="iii-feed__lane-title">{title}</p>
        <ol className="iii-feed__lane-list">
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
                  <button
                    type="button"
                    className="iii-feed__mini"
                    onClick={() => onFocus(on ? null : event.id)}
                  >
                    <EventMedia event={event} className="iii-feed__mini-media" />
                    <span className="iii-feed__mini-copy">
                      <span className="iii-feed__mini-title">
                        {event.caption?.split(/[.!?\n]/)[0]?.slice(0, 40) || mediaKindLabel(event)}
                      </span>
                      <span className="iii-feed__mini-text">
                        {event.caption || "On this line."}
                      </span>
                    </span>
                  </button>
                  {on ? (
                    <div className="iii-feed__focus">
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

  return (
    <div className="iii-feed__expand">
      <div className={`iii-feed__dual${hasBehind ? " is-dual" : ""}`}>
        {lane("Process", thread.processEvents)}
        {hasBehind ? lane("Behind", thread.behindEvents, true) : null}
      </div>
      {!hasBehind ? (
        <p className="iii-feed__hint">Behind-the-scenes for this process land beside the work.</p>
      ) : null}
    </div>
  );
}
