"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import type { ProfileMoment } from "@/types/profile";
import { buildMorphlineThreads } from "@/lib/portfolio/build-morphline-threads";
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
      {threads.map((thread) => {
        const vaultHref =
          vaultLinkOverride ?? (thread.projectId ? `/projects/${thread.projectId}` : null);
        return (
          <article key={thread.id} className="morphline__thread">
            <header className="morphline__thread-head">
              <h3 className="morphline__thread-title">{thread.title}</h3>
              <p className="morphline__thread-meta">
                {thread.events.length} {thread.events.length === 1 ? "moment" : "moments"} · linked
                {vaultHref ? (
                  <>
                    {" · "}
                    <Link href={vaultHref} className="morphline__thread-link">
                      Open line
                    </Link>
                  </>
                ) : null}
              </p>
            </header>

            <ol className="morphline__list">
              {thread.events.map((event, index) => {
                const isLast = index === thread.events.length - 1;
                const isOpen = openId === event.id;
                const isChronicle = Boolean(event.projectId && isSyntheticProjectMoment(event.id));

                return (
                  <li key={event.id} className={`morphline__node${isOpen ? " is-open" : ""}`}>
                    <div className="morphline__spine" aria-hidden>
                      <span className="morphline__dot" />
                      {!isLast ? <span className="morphline__link" /> : null}
                    </div>

                    <div className="morphline__card">
                      <button
                        type="button"
                        className="morphline__event"
                        onClick={() => setOpenId(isOpen ? null : event.id)}
                        aria-expanded={isOpen}
                      >
                        <span className="morphline__when">{relativeWhen(event.createdAt)}</span>
                        <span className="morphline__caption">{event.caption || "A moment on the line"}</span>
                        {event.mediaUrl ? (
                          <span className="morphline__thumb" aria-hidden>
                            {event.mediaKind === "video" ? (
                              <video src={event.mediaUrl} muted playsInline />
                            ) : (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img src={event.mediaUrl} alt="" />
                            )}
                          </span>
                        ) : null}
                      </button>

                      {isOpen ? (
                        <div className="morphline__detail">
                          {isChronicle && event.projectId ? (
                            <ChronicleTimelapse
                              projectId={event.projectId}
                              projectTitle={event.projectTitle}
                              stateCount={event.stateCount}
                              feedMode
                            />
                          ) : event.mediaUrl ? (
                            event.mediaKind === "video" ? (
                              <video
                                src={event.mediaUrl}
                                className="morphline__media"
                                controls
                                playsInline
                              />
                            ) : (
                              <FramedImage
                                src={event.mediaUrl}
                                objectPosition={event.mediaObjectPosition ?? "50% 50%"}
                                editable={isOwner}
                                onPositionChange={(pos) => onMediaPositionChange?.(event.id, pos)}
                                className="morphline__media-wrap"
                              />
                            )
                          ) : null}

                          <p className="morphline__detail-caption">{event.caption}</p>
                          <time className="morphline__detail-time" dateTime={event.createdAt}>
                            {formatWhen(event.createdAt)}
                          </time>

                          {!isLast ? (
                            <p className="morphline__continues">
                              Continues → {thread.events[index + 1]?.caption.slice(0, 40) || "next moment"}
                            </p>
                          ) : (
                            <p className="morphline__continues morphline__continues--end">End of this line — for now</p>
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
          </article>
        );
      })}
    </div>
  );
}
