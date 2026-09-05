"use client";

import { useEffect, useRef, useState } from "react";
import {
  Ii1CommentIcon,
  Ii1ForkActionIcon,
  Ii1HeartIcon,
  Ii1RepostIcon,
  Ii1SaveIcon,
  Ii1ShareIcon,
  Ii1StatsIcon,
} from "@/components/feed/Ii1ActionIcons";
import { softRailCount } from "@/lib/social/ii1-engagement-rail";
import { II1_LINE_FORK_VERB, II1_LINE_REPLY_VERB } from "@/lib/ii1/shipped-lines";

type Props = {
  loved: boolean;
  omg: boolean;
  reposted: boolean;
  saved: boolean;
  loves: number;
  omgCount: number;
  reposts: number;
  views: number;
  sealCount: number;
  hideCounts?: boolean;
  /** Aria/title for the seal / Add on control. */
  sealVerb?: string;
  onLove: () => void;
  onOmg: () => void;
  onRepost: () => void;
  onSave: () => void;
  onSeal: () => void;
  onQuote: () => void;
  onSend: () => void;
  onFork?: () => void;
};

/**
 * Line engagement row: tight icon+count (IG density), nested Repost menu, stats bars.
 */
export function Ii1LineEngagementRail({
  loved,
  omg,
  reposted,
  saved,
  loves,
  omgCount,
  reposts,
  views,
  sealCount,
  hideCounts = false,
  sealVerb = II1_LINE_REPLY_VERB,
  onLove,
  onOmg,
  onRepost,
  onSave,
  onSeal,
  onQuote,
  onSend,
  onFork,
}: Props) {
  const loveLabel = softRailCount(loves, { hideCount: hideCounts });
  const omgLabel = softRailCount(omgCount, { hideCount: hideCounts });
  const sealLabel = softRailCount(sealCount, { hideCount: hideCounts });
  const repostLabel = softRailCount(reposts, { hideCount: hideCounts });
  const readLabel = softRailCount(views, { hideCount: hideCounts });
  const [repostMenuOpen, setRepostMenuOpen] = useState(false);
  const repostWrapRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!repostMenuOpen) return;
    function onDoc(e: MouseEvent | TouchEvent) {
      const el = repostWrapRef.current;
      if (!el) return;
      if (e.target instanceof Node && !el.contains(e.target)) {
        setRepostMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("touchstart", onDoc);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("touchstart", onDoc);
    };
  }, [repostMenuOpen]);

  return (
    <div className="ii1-line-rail">
      <div className="ii1-line-rail__actions">
        <span className="ii1-post__action-wrap ii1-line-rail__pair">
          <button
            type="button"
            className={`ii1-post__action${loved ? " is-on" : ""}`}
            aria-pressed={loved}
            aria-label="Love"
            title="Love"
            onClick={onLove}
          >
            <Ii1HeartIcon filled={loved} />
          </button>
          {loveLabel ? <span className="ii1-post__count">{loveLabel}</span> : null}
        </span>

        <span className="ii1-post__action-wrap ii1-line-rail__pair">
          <button
            type="button"
            className={`ii1-post__action${omg ? " is-on" : ""}`}
            aria-pressed={omg}
            aria-label="OMG"
            title="OMG"
            onClick={onOmg}
          >
            <span className="ii1-line-rail__omg" aria-hidden>
              OMG
            </span>
          </button>
          {omgLabel ? <span className="ii1-post__count">{omgLabel}</span> : null}
        </span>

        <span className="ii1-post__action-wrap ii1-line-rail__pair">
          <button
            type="button"
            className="ii1-post__action"
            aria-label={sealVerb}
            title={sealVerb}
            onClick={onSeal}
          >
            <Ii1CommentIcon />
          </button>
          {sealLabel ? <span className="ii1-post__count">{sealLabel}</span> : null}
        </span>

        <span className="ii1-post__action-wrap ii1-line-rail__pair ii1-line-rail__repost" ref={repostWrapRef}>
          <button
            type="button"
            className={`ii1-post__action${reposted || repostMenuOpen ? " is-on" : ""}`}
            aria-pressed={reposted}
            aria-expanded={repostMenuOpen}
            aria-haspopup="menu"
            aria-label="Repost"
            title="Repost"
            onClick={() => setRepostMenuOpen((v) => !v)}
          >
            <Ii1RepostIcon />
          </button>
          {repostLabel ? <span className="ii1-post__count">{repostLabel}</span> : null}
          {repostMenuOpen ? (
            <div className="ii1-line-rail__repost-menu" role="menu" aria-label="Repost options">
              <button
                type="button"
                role="menuitem"
                className="ii1-line-rail__repost-item"
                onClick={() => {
                  setRepostMenuOpen(false);
                  onRepost();
                }}
              >
                {reposted ? "Undo Repost" : "Repost"}
              </button>
              <button
                type="button"
                role="menuitem"
                className="ii1-line-rail__repost-item"
                onClick={() => {
                  setRepostMenuOpen(false);
                  onQuote();
                }}
              >
                Repost with quote
              </button>
            </div>
          ) : null}
        </span>

        <span className="ii1-post__action-wrap ii1-line-rail__pair">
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
        </span>

        {readLabel ? (
          <span className="ii1-post__action-wrap ii1-line-rail__pair ii1-line-rail__views" aria-label={`${readLabel} views`}>
            <span className="ii1-line-rail__stats-icon" aria-hidden>
              <Ii1StatsIcon />
            </span>
            <span className="ii1-post__count">{readLabel}</span>
          </span>
        ) : null}

        <button type="button" className="ii1-post__action" aria-label="Send" title="Send" onClick={onSend}>
          <Ii1ShareIcon />
        </button>
        {onFork ? (
          <button
            type="button"
            className="ii1-post__action ii1-post__action--fork"
            aria-label={II1_LINE_FORK_VERB}
            title={II1_LINE_FORK_VERB}
            onClick={onFork}
          >
            <Ii1ForkActionIcon />
          </button>
        ) : null}
      </div>
    </div>
  );
}
