"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import type { ProfileMoment } from "@/types/profile";
import { buildMorphlineFeed } from "@/lib/portfolio/build-morphline-feed";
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
      <div className={`${className ?? ""} morph-feed__media--empty`}>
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

function LightningStrip({
  direction,
  accentIndex,
  processTitle,
}: {
  direction: "up" | "down";
  accentIndex: number;
  processTitle: string;
}) {
  return (
    <div
      className={`morph-feed__bolt morph-feed__bolt--${direction} morph-feed__bolt--accent-${accentIndex}`}
      aria-hidden
      title={`Same process · ${processTitle}`}
    >
      <span className="morph-feed__bolt-line" />
      <span className="morph-feed__bolt-zap" />
      <span className="morph-feed__bolt-line" />
    </div>
  );
}

function GraphSheet({
  thread,
  activeId,
  onClose,
  onSelect,
  vaultHref,
  isOwner,
  onDelete,
  onMediaPositionChange,
}: {
  thread: MorphlineThread;
  activeId: string;
  onClose: () => void;
  onSelect: (id: string) => void;
  vaultHref: string | null;
  isOwner: boolean;
  onDelete?: (id: string) => void;
  onMediaPositionChange?: (momentId: string, position: string) => void;
}) {
  const hasBehind = thread.behindEvents.length > 0;
  const lanes = hasBehind
    ? [
        { key: "process", title: "Process", events: thread.processEvents },
        { key: "behind", title: "Behind", events: thread.behindEvents },
      ]
    : [{ key: "process", title: "Process", events: thread.processEvents }];

  return (
    <div className="morph-feed__sheet" role="dialog" aria-label={`${thread.title} line`}>
      <div className="morph-feed__sheet-bar">
        <div>
          <p className="morph-feed__sheet-kicker">Line</p>
          <h3 className="morph-feed__sheet-title">{thread.title}</h3>
        </div>
        <button type="button" className="morph-feed__sheet-close" onClick={onClose}>
          Close
        </button>
      </div>
      {vaultHref ? (
        <Link href={vaultHref} className="morph-feed__sheet-vault">
          Open full line
        </Link>
      ) : null}
      <div className={`morph-feed__sheet-grid${hasBehind ? " is-dual" : ""}`}>
        {lanes.map((lane) => (
          <div key={lane.key} className="morph-feed__sheet-lane">
            <p className="morph-feed__sheet-lane-title">{lane.title}</p>
            <ol className="morph-feed__sheet-list">
              {lane.events.map((event) => {
                const isChronicle = Boolean(event.projectId && isSyntheticProjectMoment(event.id));
                const open = activeId === event.id;
                return (
                  <li key={event.id}>
                    <button
                      type="button"
                      className={`morph-feed__sheet-item${open ? " is-on" : ""}`}
                      onClick={() => onSelect(event.id)}
                    >
                      <EventMedia event={event} className="morph-feed__sheet-thumb" />
                      <span>
                        <span className="morph-feed__sheet-when">{relativeWhen(event.createdAt)}</span>
                        <span className="morph-feed__sheet-cap">
                          {event.caption || mediaKindLabel(event)}
                        </span>
                      </span>
                    </button>
                    {open ? (
                      <div className="morph-feed__sheet-detail">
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
                            className="morph-feed__detail-media"
                          />
                        ) : (
                          <EventMedia event={event} className="morph-feed__detail-media" controls />
                        )}
                        {onDelete && !isSyntheticProjectMoment(event.id) ? (
                          <button
                            type="button"
                            className="morph-feed__remove"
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
            </ol>
          </div>
        ))}
      </div>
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
  const feed = useMemo(() => buildMorphlineFeed(moments), [moments]);
  const [sheetThreadId, setSheetThreadId] = useState<string | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const morphline = MORPHO_ACTIVITY_BY_ID.morphline;

  const sheetThread = feed.find((f) => f.threadId === sheetThreadId)?.thread ?? null;

  if (feed.length === 0) {
    return (
      <div className="esi-feed__empty">
        <p className="esi-feed__empty-title">{emptyTitle}</p>
        <p className="esi-feed__empty-body">{emptyBody}</p>
      </div>
    );
  }

  return (
    <div className="morph-feed" aria-label={morphline.name}>
      {feed.map((item) => {
        const { event, linksUp, linksDown, threadTitle, accentIndex, thread } = item;
        const isChronicle = Boolean(event.projectId && isSyntheticProjectMoment(event.id));
        const vaultHref =
          vaultLinkOverride ?? (item.projectId ? `/projects/${item.projectId}` : null);

        return (
          <div key={event.id} className={`morph-feed__block morph-feed__block--accent-${accentIndex}`}>
            {linksUp ? (
              <LightningStrip direction="up" accentIndex={accentIndex} processTitle={threadTitle} />
            ) : (
              <div className="morph-feed__break" aria-hidden />
            )}

            <article className="morph-feed__post">
              <header className="morph-feed__head">
                <div className="morph-feed__who">
                  <span className="morph-feed__avatar" aria-hidden>
                    {profileAvatarUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={profileAvatarUrl} alt="" />
                    ) : (
                      (profileHandle ?? "?").slice(0, 1).toUpperCase()
                    )}
                  </span>
                  <div className="morph-feed__who-text">
                    {profileHandle ? (
                      <span className="morph-feed__handle">@{profileHandle}</span>
                    ) : null}
                    <span className="morph-feed__process">{threadTitle}</span>
                  </div>
                </div>
                <time className="morph-feed__time" dateTime={event.createdAt}>
                  {relativeWhen(event.createdAt)}
                </time>
              </header>

              <div className="morph-feed__stage">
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
                    className="morph-feed__visual-wrap"
                  />
                ) : (
                  <EventMedia event={event} className="morph-feed__visual" controls />
                )}
              </div>

              <div className="morph-feed__actions">
                <button
                  type="button"
                  className="morph-feed__action morph-feed__action--bolt"
                  onClick={() => {
                    setSheetThreadId(thread.id);
                    setActiveId(event.id);
                  }}
                >
                  ⚡ Line
                </button>
                {vaultHref ? (
                  <Link href={vaultHref} className="morph-feed__action">
                    Open
                  </Link>
                ) : null}
                {onDelete && !isSyntheticProjectMoment(event.id) ? (
                  <button
                    type="button"
                    className="morph-feed__action morph-feed__action--danger"
                    onClick={() => onDelete(event.id)}
                  >
                    Remove
                  </button>
                ) : null}
              </div>

              <p className="morph-feed__caption">
                {profileHandle ? <strong>@{profileHandle} </strong> : null}
                {event.caption}
              </p>
            </article>

            {linksDown ? (
              <LightningStrip
                direction="down"
                accentIndex={accentIndex}
                processTitle={threadTitle}
              />
            ) : null}
          </div>
        );
      })}

      {sheetThread && activeId ? (
        <GraphSheet
          thread={sheetThread}
          activeId={activeId}
          onClose={() => {
            setSheetThreadId(null);
            setActiveId(null);
          }}
          onSelect={setActiveId}
          vaultHref={
            vaultLinkOverride ??
            (sheetThread.projectId ? `/projects/${sheetThread.projectId}` : null)
          }
          isOwner={isOwner}
          onDelete={onDelete}
          onMediaPositionChange={onMediaPositionChange}
        />
      ) : null}
    </div>
  );
}
