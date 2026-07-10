"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import type { ProfileMoment } from "@/types/profile";
import { buildMorphlineFeed, type MorphlineFeedItem } from "@/lib/portfolio/build-morphline-feed";
import { mediaKindLabel, type MorphlineThread } from "@/lib/portfolio/build-morphline-threads";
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
      <div className={`${className ?? ""} morph-ig__empty`}>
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

/** Soft bolt between two posts on the same process — almost invisible. */
function SoftLink({ accentIndex }: { accentIndex: number }) {
  return (
    <div className={`morph-ig__softlink morph-ig__softlink--a${accentIndex}`} aria-hidden>
      <span className="morph-ig__softlink-line" />
      <span className="morph-ig__softlink-zap" />
      <span className="morph-ig__softlink-line" />
    </div>
  );
}

function ProcessSheet({
  thread,
  focusId,
  onClose,
  onFocus,
  vaultHref,
  isOwner,
  onDelete,
  onMediaPositionChange,
}: {
  thread: MorphlineThread;
  focusId: string;
  onClose: () => void;
  onFocus: (id: string) => void;
  vaultHref: string | null;
  isOwner: boolean;
  onDelete?: (id: string) => void;
  onMediaPositionChange?: (momentId: string, position: string) => void;
}) {
  const hasBehind = thread.behindEvents.length > 0;

  return (
    <div className="morph-ig__sheet" role="dialog" aria-modal="true" aria-label={thread.title}>
      <div className="morph-ig__sheet-handle" aria-hidden />
      <div className="morph-ig__sheet-top">
        <div>
          <p className="morph-ig__sheet-kicker">Process</p>
          <h3 className="morph-ig__sheet-title">{thread.title}</h3>
        </div>
        <button type="button" className="morph-ig__sheet-x" onClick={onClose}>
          Done
        </button>
      </div>

      {/* Horizontal strip — the linked list, social carousel style */}
      <div className={`morph-ig__carousel morph-ig__carousel--a${thread.accentIndex}`}>
        <div className="morph-ig__carousel-wire" aria-hidden />
        {thread.events.map((event) => (
          <button
            key={event.id}
            type="button"
            className={`morph-ig__carousel-bead${focusId === event.id ? " is-on" : ""}`}
            onClick={() => onFocus(event.id)}
          >
            <EventMedia event={event} className="morph-ig__carousel-media" />
          </button>
        ))}
      </div>

      {/* Process | Behind */}
      <div className={`morph-ig__dual${hasBehind ? " is-dual" : ""}`}>
        <Lane
          title="Process"
          events={thread.processEvents}
          focusId={focusId}
          onFocus={onFocus}
          isOwner={isOwner}
          onDelete={onDelete}
          onMediaPositionChange={onMediaPositionChange}
        />
        {hasBehind ? (
          <Lane
            title="Behind"
            events={thread.behindEvents}
            focusId={focusId}
            onFocus={onFocus}
            soft
            isOwner={isOwner}
            onDelete={onDelete}
            onMediaPositionChange={onMediaPositionChange}
          />
        ) : (
          <p className="morph-ig__dual-empty">Behind-the-scenes for this process show up here.</p>
        )}
      </div>

      {vaultHref ? (
        <Link href={vaultHref} className="morph-ig__sheet-vault">
          Open full line
        </Link>
      ) : null}
    </div>
  );
}

function Lane({
  title,
  events,
  focusId,
  onFocus,
  soft = false,
  isOwner,
  onDelete,
  onMediaPositionChange,
}: {
  title: string;
  events: ProfileMoment[];
  focusId: string;
  onFocus: (id: string) => void;
  soft?: boolean;
  isOwner: boolean;
  onDelete?: (id: string) => void;
  onMediaPositionChange?: (momentId: string, position: string) => void;
}) {
  return (
    <div className={`morph-ig__lane${soft ? " is-soft" : ""}`}>
      <p className="morph-ig__lane-title">{title}</p>
      <ul className="morph-ig__lane-list">
        {events.map((event) => {
          const open = focusId === event.id;
          const isChronicle = Boolean(event.projectId && isSyntheticProjectMoment(event.id));
          return (
            <li key={event.id}>
              <button
                type="button"
                className={`morph-ig__lane-item${open ? " is-on" : ""}`}
                onClick={() => onFocus(event.id)}
              >
                <EventMedia event={event} className="morph-ig__lane-thumb" />
                <span>
                  <span className="morph-ig__lane-when">{relativeWhen(event.createdAt)}</span>
                  <span className="morph-ig__lane-cap">{event.caption || mediaKindLabel(event)}</span>
                </span>
              </button>
              {open ? (
                <div className="morph-ig__lane-focus">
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
                      className="morph-ig__focus-media"
                    />
                  ) : (
                    <EventMedia event={event} className="morph-ig__focus-media" controls />
                  )}
                  {onDelete && !isSyntheticProjectMoment(event.id) ? (
                    <button
                      type="button"
                      className="morph-ig__remove"
                      onClick={() => onDelete(event.id)}
                    >
                      Remove
                    </button>
                  ) : null}
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function FeedPost({
  item,
  profileHandle,
  profileAvatarUrl,
  showSoftLinkAbove,
  onOpenProcess,
  isOwner,
  onDelete,
  onMediaPositionChange,
}: {
  item: MorphlineFeedItem;
  profileHandle?: string;
  profileAvatarUrl?: string;
  showSoftLinkAbove: boolean;
  onOpenProcess: () => void;
  isOwner: boolean;
  onDelete?: (id: string) => void;
  onMediaPositionChange?: (momentId: string, position: string) => void;
}) {
  const { event, threadTitle, accentIndex } = item;
  const isChronicle = Boolean(event.projectId && isSyntheticProjectMoment(event.id));

  return (
    <div className={`morph-ig__block morph-ig__block--a${accentIndex}`}>
      {showSoftLinkAbove ? <SoftLink accentIndex={accentIndex} /> : <div className="morph-ig__gap" />}

      <article className="morph-ig__post">
        <header className="morph-ig__head">
          <button type="button" className="morph-ig__user" onClick={onOpenProcess}>
            <span className="morph-ig__avatar" aria-hidden>
              {profileAvatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={profileAvatarUrl} alt="" />
              ) : (
                (profileHandle ?? "?").slice(0, 1).toUpperCase()
              )}
            </span>
            <span className="morph-ig__user-meta">
              {profileHandle ? <span className="morph-ig__handle">@{profileHandle}</span> : null}
              <span className="morph-ig__process">{threadTitle}</span>
            </span>
          </button>
          <time className="morph-ig__time" dateTime={event.createdAt}>
            {relativeWhen(event.createdAt)}
          </time>
        </header>

        <div className="morph-ig__media">
          {isChronicle && event.projectId ? (
            <ChronicleTimelapse
              projectId={event.projectId}
              projectTitle={event.projectTitle}
              stateCount={event.stateCount}
              feedMode
            />
          ) : event.mediaUrl && event.mediaKind !== "video" && isOwner ? (
            <FramedImage
              src={event.mediaUrl}
              objectPosition={event.mediaObjectPosition ?? "50% 50%"}
              editable
              onPositionChange={(pos) => onMediaPositionChange?.(event.id, pos)}
              className="morph-ig__visual-wrap"
            />
          ) : (
            <EventMedia event={event} className="morph-ig__visual" controls />
          )}
        </div>

        <div className="morph-ig__bar">
          <button type="button" className="morph-ig__bar-btn" onClick={onOpenProcess}>
            View process
          </button>
          {onDelete && !isSyntheticProjectMoment(event.id) ? (
            <button type="button" className="morph-ig__bar-btn is-muted" onClick={() => onDelete(event.id)}>
              Remove
            </button>
          ) : null}
        </div>

        <p className="morph-ig__caption">
          {profileHandle ? <strong>@{profileHandle} </strong> : null}
          {event.caption}
        </p>
      </article>
    </div>
  );
}

/**
 * Public Morphline = Instagram/TikTok-style vertical feed.
 * Process strips + Process|Behind open from a post — not the default view.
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
  const feed = useMemo(() => buildMorphlineFeed(moments), [moments]);
  const [sheet, setSheet] = useState<{ threadId: string; focusId: string } | null>(null);
  const morphline = MORPHO_ACTIVITY_BY_ID.morphline;

  const sheetItem = sheet ? feed.find((f) => f.threadId === sheet.threadId) : null;

  if (feed.length === 0) {
    return (
      <div className="esi-feed__empty">
        <p className="esi-feed__empty-title">{emptyTitle}</p>
        <p className="esi-feed__empty-body">{emptyBody}</p>
      </div>
    );
  }

  return (
    <div className="morph-ig" aria-label={morphline.name}>
      {feed.map((item, index) => {
        const newer = feed[index - 1];
        const showSoftLinkAbove = Boolean(newer && newer.threadId === item.threadId);
        return (
          <FeedPost
            key={item.event.id}
            item={item}
            profileHandle={profileHandle}
            profileAvatarUrl={profileAvatarUrl}
            showSoftLinkAbove={showSoftLinkAbove}
            onOpenProcess={() => setSheet({ threadId: item.threadId, focusId: item.event.id })}
            isOwner={isOwner}
            onDelete={onDelete}
            onMediaPositionChange={onMediaPositionChange}
          />
        );
      })}

      {sheet && sheetItem ? (
        <>
          <button
            type="button"
            className="morph-ig__backdrop"
            aria-label="Close"
            onClick={() => setSheet(null)}
          />
          <ProcessSheet
            thread={sheetItem.thread}
            focusId={sheet.focusId}
            onClose={() => setSheet(null)}
            onFocus={(id) => setSheet({ threadId: sheet.threadId, focusId: id })}
            vaultHref={
              vaultLinkOverride ??
              (sheetItem.projectId ? `/projects/${sheetItem.projectId}` : null)
            }
            isOwner={isOwner}
            onDelete={onDelete}
            onMediaPositionChange={onMediaPositionChange}
          />
        </>
      ) : null}
    </div>
  );
}
