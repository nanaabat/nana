"use client";

import type { ReactNode } from "react";
import {
  Ii1CommentIcon,
  Ii1ForkActionIcon,
  Ii1HeartIcon,
  Ii1SaveIcon,
  Ii1ShareIcon,
  Ii1ZipActionIcon,
} from "@/components/feed/Ii1ActionIcons";
import { softRailCount } from "@/lib/social/ii1-engagement-rail";

export type Ii1EngagementRailProps = {
  /** Feed row vs immersive / Reels side rail. */
  variant: "feed" | "immersive";
  liked: boolean;
  saved: boolean;
  likeCount: number;
  commentCount: number;
  saveCount: number;
  forkCount?: number;
  /** Hide soft numbers on the viewer's own posts. */
  hideCounts?: boolean;
  commentsEnabled?: boolean;
  canFork?: boolean;
  canZip?: boolean;
  /** Immersive: avatar (or other chrome) above Love. */
  leading?: ReactNode;
  onLove: () => void;
  onComment: () => void;
  onShare: () => void;
  onSave: () => void;
  onFork?: () => void;
  onZip?: () => void;
};

/**
 * Canonical II.I action order (IG + vault):
 * Love · Comment · Share · [Fork] · [Zip]  ……  Save
 * Same icons and order on feed and immersive.
 */
export function Ii1EngagementRail({
  variant,
  liked,
  saved,
  likeCount,
  commentCount,
  saveCount,
  forkCount = 0,
  hideCounts = false,
  commentsEnabled = true,
  canFork = false,
  canZip = false,
  leading = null,
  onLove,
  onComment,
  onShare,
  onSave,
  onFork,
  onZip,
}: Ii1EngagementRailProps) {
  const countOpts = { hideCount: hideCounts };
  const loveLabel = softRailCount(likeCount, countOpts);
  const commentLabel = softRailCount(commentCount, countOpts);
  const saveLabel = softRailCount(saveCount, countOpts);
  const forkLabel = softRailCount(forkCount, countOpts);

  if (variant === "immersive") {
    return (
      <aside className="ii1-immersive__rail" aria-label="Post actions">
        {leading}
        <button
          type="button"
          className={`ii1-immersive__action${liked ? " is-on" : ""}`}
          aria-pressed={liked}
          aria-label="Love"
          onClick={onLove}
        >
          <Ii1HeartIcon filled={liked} />
          <small>{loveLabel ?? "Love"}</small>
        </button>
        <button
          type="button"
          className="ii1-immersive__action"
          aria-label="Comment"
          disabled={!commentsEnabled}
          onClick={onComment}
        >
          <Ii1CommentIcon />
          <small>{commentLabel ?? "Comment"}</small>
        </button>
        <button type="button" className="ii1-immersive__action" aria-label="Share" onClick={onShare}>
          <Ii1ShareIcon />
          <small>Share</small>
        </button>
        {canFork ? (
          <button
            type="button"
            className="ii1-immersive__action"
            aria-label="Fork vault"
            onClick={onFork}
          >
            <Ii1ForkActionIcon />
            <small>{forkLabel ?? "Fork"}</small>
          </button>
        ) : null}
        {canZip ? (
          <button
            type="button"
            className="ii1-immersive__action"
            aria-label="Zip rejoin to parent vault"
            onClick={onZip}
          >
            <Ii1ZipActionIcon />
            <small>Zip</small>
          </button>
        ) : null}
        <button
          type="button"
          className={`ii1-immersive__action${saved ? " is-on" : ""}`}
          aria-pressed={saved}
          aria-label="Save"
          onClick={onSave}
        >
          <Ii1SaveIcon filled={saved} />
          <small>{saveLabel ?? "Save"}</small>
        </button>
      </aside>
    );
  }

  return (
    <div className="ii1-post__actions">
      <div className="ii1-post__actions-left">
        <span className="ii1-post__action-wrap">
          <button
            type="button"
            className={`ii1-post__action${liked ? " is-on" : ""}`}
            aria-pressed={liked}
            aria-label="Love"
            title="Love"
            onClick={onLove}
          >
            <Ii1HeartIcon filled={liked} />
          </button>
          {loveLabel ? <span className="ii1-post__count">{loveLabel}</span> : null}
        </span>
        <span className="ii1-post__action-wrap">
          <button
            type="button"
            className="ii1-post__action"
            aria-label="Comment"
            title="Comment"
            disabled={!commentsEnabled}
            onClick={onComment}
          >
            <Ii1CommentIcon />
          </button>
          {commentLabel ? <span className="ii1-post__count">{commentLabel}</span> : null}
        </span>
        <button
          type="button"
          className="ii1-post__action"
          aria-label="Share"
          title="Share"
          onClick={onShare}
        >
          <Ii1ShareIcon />
        </button>
        {canFork ? (
          <span className="ii1-post__action-wrap">
            <button
              type="button"
              className="ii1-post__action"
              aria-label="Fork vault"
              title="Fork"
              onClick={onFork}
            >
              <Ii1ForkActionIcon />
            </button>
            {forkLabel ? <span className="ii1-post__count">{forkLabel}</span> : null}
          </span>
        ) : null}
        {canZip ? (
          <button
            type="button"
            className="ii1-post__action"
            aria-label="Zip rejoin to parent vault"
            title="Zip rejoin"
            onClick={onZip}
          >
            <Ii1ZipActionIcon />
          </button>
        ) : null}
      </div>
      <span className="ii1-post__action-wrap">
        <button
          type="button"
          className={`ii1-post__action${saved ? " is-on" : ""}`}
          aria-pressed={saved}
          aria-label="Save"
          title="Save"
          onClick={onSave}
        >
          <Ii1SaveIcon filled={saved} />
        </button>
        {saveLabel ? <span className="ii1-post__count">{saveLabel}</span> : null}
      </span>
    </div>
  );
}
