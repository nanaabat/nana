"use client";

import { useMemo, useState, type CSSProperties, type KeyboardEvent } from "react";
import Link from "next/link";
import {
  II1_ASPECT_RATIO,
  II1_BRAND,
  II1_MAIN_MAX_WIDTH,
  defaultLaneOrder,
  type Ii1Post,
  type Ii1ProcessLane,
} from "@/lib/morpho/post-formats";

type Props = {
  post: Ii1Post;
  feedContext?: "explore" | "profile";
  profileHandle?: string;
  showAuthor?: boolean;
  onDelete?: (id: string) => void;
};

function relativeWhen(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const days = Math.floor(diff / 86400000);
  if (days < 1) return "Today";
  if (days === 1) return "1d";
  if (days < 14) return `${days}d`;
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function HeartIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M12 20s-7-4.4-7-9.2A3.8 3.8 0 0 1 12 7.5a3.8 3.8 0 0 1 7 3.3C19 15.6 12 20 12 20Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function CommentIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M5 6.5A2.5 2.5 0 0 1 7.5 4h9A2.5 2.5 0 0 1 19 6.5v7A2.5 2.5 0 0 1 16.5 16H10l-4 3.2V16H7.5A2.5 2.5 0 0 1 5 13.5v-7Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function SaveIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M7 4h10a1 1 0 0 1 1 1v15l-6-3.2L6 20V5a1 1 0 0 1 1-1Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function Ii1PostCard({
  post,
  feedContext = "explore",
  profileHandle,
  showAuthor,
  onDelete,
}: Props) {
  const lanes = useMemo(() => defaultLaneOrder(post.lanes), [post.lanes]);
  const [activeLaneId, setActiveLaneId] = useState(
    () => lanes.find((l) => l.steps.length > 0)?.id ?? lanes[0]?.id ?? "design",
  );
  const activeLane: Ii1ProcessLane | undefined =
    lanes.find((l) => l.id === activeLaneId) ?? lanes[0];
  const [activeStepId, setActiveStepId] = useState(post.main.id);
  const [liked, setLiked] = useState(false);
  const [saved, setSaved] = useState(false);

  const activeStep =
    activeLane?.steps.find((s) => s.id === activeStepId) ??
    activeLane?.steps[activeLane.steps.length - 1] ??
    post.main;

  const displayMain = activeStep.url ? activeStep : post.main;
  const isStory = post.aspect === "story";
  const author = post.author;
  const handle = author?.handle ?? profileHandle;
  const shouldShowAuthor = showAuthor ?? feedContext === "explore";

  function selectLane(laneId: string) {
    setActiveLaneId(laneId);
    const lane = lanes.find((l) => l.id === laneId);
    const last = lane?.steps[lane.steps.length - 1];
    if (last) setActiveStepId(last.id);
  }

  function selectStep(stepId: string) {
    setActiveStepId(stepId);
  }

  function onRailKey(e: KeyboardEvent) {
    const idx = lanes.findIndex((l) => l.id === activeLaneId);
    if (e.key === "ArrowUp" && idx > 0) {
      e.preventDefault();
      selectLane(lanes[idx - 1].id);
    }
    if (e.key === "ArrowDown" && idx < lanes.length - 1) {
      e.preventDefault();
      selectLane(lanes[idx + 1].id);
    }
  }

  async function copyShare() {
    if (!handle || typeof window === "undefined") return;
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/u/${handle}`);
    } catch {
      // ignore
    }
  }

  const storyIndex = Math.max(
    0,
    (activeLane?.steps.findIndex((s) => s.id === activeStepId) ?? 0),
  );
  const storyCount = Math.max(1, activeLane?.steps.length ?? 1);

  return (
    <article
      className={`ii1-post ii1-post--${post.aspect} ii1-post--${feedContext}`}
      role="listitem"
      data-lane={activeLaneId}
    >
      <header className="ii1-post__head">
        <div className="ii1-post__head-left">
          {shouldShowAuthor && handle ? (
            <Link href={`/u/${handle}`} className="ii1-post__user">
              <span className="ii1-post__avatar" aria-hidden>
                {author?.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={author.avatarUrl} alt="" />
                ) : (
                  initials(author?.displayName ?? handle)
                )}
              </span>
              <span className="ii1-post__user-meta">
                <span className="ii1-post__handle">@{handle}</span>
                <time className="ii1-post__when" dateTime={post.createdAt}>
                  {relativeWhen(post.createdAt)}
                </time>
              </span>
            </Link>
          ) : (
            <div className="ii1-post__user ii1-post__user--static">
              <span className="ii1-post__mark">{II1_BRAND.mark}</span>
              <time className="ii1-post__when" dateTime={post.createdAt}>
                {relativeWhen(post.createdAt)}
              </time>
            </div>
          )}
        </div>
        <span className="ii1-post__brand" aria-label={II1_BRAND.name}>
          {II1_BRAND.mark}
        </span>
      </header>

      <div
        className="ii1-post__stage"
        style={
          {
            "--ii1-aspect": II1_ASPECT_RATIO[post.aspect],
            "--ii1-main-max": II1_MAIN_MAX_WIDTH[post.aspect],
          } as CSSProperties
        }
      >
        <div className="ii1-post__main">
          {displayMain.url ? (
            displayMain.mediaKind === "video" ? (
              <video
                src={displayMain.url}
                className="ii1-post__visual"
                muted
                playsInline
                controls
                loop
              />
            ) : displayMain.mediaKind === "pdf" ? (
              <div className="ii1-post__pdf" role="img" aria-label={displayMain.label ?? "PDF"}>
                <span className="ii1-post__pdf-label">PDF</span>
                <span className="ii1-post__pdf-hint">Book flip coming in W2</span>
              </div>
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={displayMain.url}
                alt={displayMain.label ?? post.caption}
                className="ii1-post__visual"
              />
            )
          ) : (
            <div className="ii1-post__placeholder">
              <span className="ii1-post__placeholder-mark">{II1_BRAND.mark}</span>
              <strong>{post.caption || "Process"}</strong>
            </div>
          )}
        </div>
      </div>

      <div className={`ii1-post__process${isStory ? " ii1-post__process--story" : ""}`}>
        {!isStory ? (
          <div
            className="ii1-post__lane-rail"
            role="tablist"
            aria-label="Process lanes"
            tabIndex={0}
            onKeyDown={onRailKey}
          >
            <span className="ii1-post__lane-line" aria-hidden />
            {lanes.map((lane) => {
              const active = lane.id === activeLaneId;
              return (
                <button
                  key={lane.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  className={`ii1-post__lane-node${active ? " is-active" : ""}`}
                  title={lane.label}
                  onClick={() => selectLane(lane.id)}
                >
                  <span className="ii1-post__lane-dot" />
                  <span className="ii1-post__lane-label">{lane.label}</span>
                </button>
              );
            })}
          </div>
        ) : null}

        <div className="ii1-post__strip-wrap">
          <p className="ii1-post__strip-label">Process</p>
          {(activeLane?.steps.length ?? 0) > 0 ? (
            <div className="ii1-post__strip" role="list">
              {activeLane!.steps.map((s) => {
                const on = s.id === activeStepId;
                return (
                  <button
                    key={s.id}
                    type="button"
                    role="listitem"
                    className={`ii1-post__mini${on ? " is-active" : ""}`}
                    style={{ aspectRatio: II1_ASPECT_RATIO[post.aspect] }}
                    onClick={() => selectStep(s.id)}
                    aria-label={s.label ?? "Process step"}
                    aria-current={on ? "true" : undefined}
                  >
                    {s.url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={s.url} alt="" />
                    ) : (
                      <span className="ii1-post__mini-empty" />
                    )}
                  </button>
                );
              })}
            </div>
          ) : (
            <p className="ii1-post__strip-empty">No process steps in this lane yet.</p>
          )}
        </div>
      </div>

      {isStory ? (
        <div className="ii1-post__story-scrub">
          <div className="ii1-post__story-lanes" role="tablist" aria-label="Process lanes">
            {lanes.map((lane) => (
              <button
                key={lane.id}
                type="button"
                role="tab"
                aria-selected={lane.id === activeLaneId}
                className={`ii1-post__story-lane${lane.id === activeLaneId ? " is-active" : ""}`}
                onClick={() => selectLane(lane.id)}
              >
                {lane.label}
              </button>
            ))}
          </div>
          <input
            type="range"
            className="ii1-post__story-range"
            min={0}
            max={storyCount - 1}
            value={storyIndex}
            aria-label="Scrub process"
            onChange={(e) => {
              const next = activeLane?.steps[Number(e.target.value)];
              if (next) selectStep(next.id);
            }}
          />
        </div>
      ) : null}

      <div className="ii1-post__actions">
        <button
          type="button"
          className={`ii1-post__action${liked ? " is-on" : ""}`}
          aria-pressed={liked}
          aria-label="Like"
          onClick={() => setLiked((v) => !v)}
        >
          <HeartIcon />
          {post.likes != null ? (
            <span>{liked ? post.likes + 1 : post.likes}</span>
          ) : null}
        </button>
        <button type="button" className="ii1-post__action" aria-label="Comment">
          <CommentIcon />
          {post.comments != null ? <span>{post.comments}</span> : null}
        </button>
        <button
          type="button"
          className={`ii1-post__action ii1-post__action--end${saved ? " is-on" : ""}`}
          aria-pressed={saved}
          aria-label="Save"
          onClick={() => setSaved((v) => !v)}
        >
          <SaveIcon />
        </button>
        <button type="button" className="ii1-post__action-text" onClick={() => void copyShare()}>
          Share
        </button>
        {post.href ? (
          <Link href={post.href} className="ii1-post__action-text">
            Vault
          </Link>
        ) : null}
        {onDelete && !post.id.startsWith("ii1-demo-") ? (
          <button
            type="button"
            className="ii1-post__action-text ii1-post__action-text--danger"
            onClick={() => onDelete(post.id)}
          >
            Remove
          </button>
        ) : null}
      </div>

      {post.caption ? (
        <p className="ii1-post__caption">
          {shouldShowAuthor && handle ? <strong>@{handle}</strong> : null} {post.caption}
        </p>
      ) : null}
    </article>
  );
}
