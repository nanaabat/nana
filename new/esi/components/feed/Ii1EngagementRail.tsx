"use client";

import type { ReactNode } from "react";
import {
  Ii1CommentIcon,
  Ii1ForkActionIcon,
  Ii1HeartIcon,
  Ii1RepostIcon,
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
  reposted?: boolean;
  likeCount: number;
  commentCount: number;
  saveCount: number;
  repostCount?: number;
  forkCount?: number;
  /** Hide soft numbers on the viewer's own posts. */
  hideCounts?: boolean;
  commentsEnabled?: boolean;
  canRepost?: boolean;
  canFork?: boolean;
  /** Join = Zip rejoin when the viewer has a fork of this vault. */
  canJoin?: boolean;
  /** Open Zip request already proposed (disable propose, show Pending). */
  zipPending?: boolean;
  /** Immersive: avatar (or other chrome) above Love. */
  leading?: ReactNode;
  onLove: () => void;
  onComment: () => void;
  onRepost?: () => void;
  /** Send opens II.I DM picker (not external share). */
  onSend: () => void;
  onSave: () => void;
  onFork?: () => void;
  onJoin?: () => void;
};

/**
 * Canonical II.I action order:
 * Love · Comment · Repost · Send · [Fork] · [Zip]  ……  Save
 *
 * Zip = rejoin the viewer's fork vault to this parent (prop still named canJoin).
 */
export function Ii1EngagementRail({
  variant,
  liked,
  saved,
  reposted = false,
  likeCount,
  commentCount,
  saveCount,
  repostCount = 0,
  forkCount = 0,
  hideCounts = false,
  commentsEnabled = true,
  canRepost = true,
  canFork = false,
  canJoin = false,
  zipPending = false,
  leading = null,
  onLove,
  onComment,
  onRepost,
  onSend,
  onSave,
  onFork,
  onJoin,
}: Ii1EngagementRailProps) {
  const countOpts = { hideCount: hideCounts };
  const loveLabel = softRailCount(likeCount, countOpts);
  const commentLabel = softRailCount(commentCount, countOpts);
  const repostLabel = softRailCount(repostCount, countOpts);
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
        {canRepost ? (
          <button
            type="button"
            className={`ii1-immersive__action${reposted ? " is-on" : ""}`}
            aria-pressed={reposted}
            aria-label={reposted ? "Undo repost" : "Repost"}
            onClick={onRepost}
          >
            <Ii1RepostIcon />
            <small>{repostLabel ?? "Repost"}</small>
          </button>
        ) : null}
        <button type="button" className="ii1-immersive__action" aria-label="Send" onClick={onSend}>
          <Ii1ShareIcon />
          <small>Send</small>
        </button>
        {canFork ? (
          <button
            type="button"
            className="ii1-immersive__action"
            aria-label="Fork"
            onClick={onFork}
          >
            <Ii1ForkActionIcon />
            <small>{forkLabel ?? "Fork"}</small>
          </button>
        ) : null}
        {canJoin || zipPending ? (
          <button
            type="button"
            className={`ii1-immersive__action${zipPending ? " is-pending" : ""}`}
            aria-label={zipPending ? "Zip pending parent review" : "Zip rejoin to parent vault"}
            disabled={zipPending}
            onClick={zipPending ? undefined : onJoin}
          >
            <Ii1ZipActionIcon />
            <small>{zipPending ? "Pending" : "Zip"}</small>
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
        {canRepost ? (
          <span className="ii1-post__action-wrap">
            <button
              type="button"
              className={`ii1-post__action${reposted ? " is-on" : ""}`}
              aria-pressed={reposted}
              aria-label={reposted ? "Undo repost" : "Repost"}
              title={reposted ? "Undo repost" : "Repost"}
              onClick={onRepost}
            >
              <Ii1RepostIcon />
            </button>
            {repostLabel ? <span className="ii1-post__count">{repostLabel}</span> : null}
          </span>
        ) : null}
        <button
          type="button"
          className="ii1-post__action"
          aria-label="Send"
          title="Send"
          onClick={onSend}
        >
          <Ii1ShareIcon />
        </button>
        {canFork ? (
          <span className="ii1-post__action-wrap">
            <button
              type="button"
              className="ii1-post__action"
              aria-label="Fork"
              title="Fork"
              onClick={onFork}
            >
              <Ii1ForkActionIcon />
            </button>
            {forkLabel ? <span className="ii1-post__count">{forkLabel}</span> : null}
          </span>
        ) : null}
        {canJoin || zipPending ? (
          <button
            type="button"
            className={`ii1-post__action${zipPending ? " is-pending" : ""}`}
            aria-label={zipPending ? "Zip pending parent review" : "Zip rejoin to parent vault"}
            title={zipPending ? "Zip pending" : "Zip"}
            disabled={zipPending}
            onClick={zipPending ? undefined : onJoin}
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
