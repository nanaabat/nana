"use client";

import {
  Ii1CommentIcon,
  Ii1ForkActionIcon,
  Ii1HeartIcon,
  Ii1RepostIcon,
  Ii1SaveIcon,
  Ii1ShareIcon,
} from "@/components/feed/Ii1ActionIcons";
import { softRailCount } from "@/lib/social/ii1-engagement-rail";
import { II1_LINE_FORK_VERB, II1_LINE_QUOTE_VERB, II1_LINE_REPLY_VERB } from "@/lib/ii1/shipped-lines";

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
  onLove: () => void;
  onOmg: () => void;
  onRepost: () => void;
  onSave: () => void;
  onSeal: () => void;
  onQuote: () => void;
  onSend: () => void;
  onFork?: () => void;
};

function statCount(n: number, hide: boolean): string | null {
  if (hide || n <= 0) return null;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 10_000) return `${Math.round(n / 1000)}K`;
  return String(n);
}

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
  const sealLabel = softRailCount(sealCount, { hideCount: hideCounts });
  const repostLabel = softRailCount(reposts, { hideCount: hideCounts });
  const readLabel = statCount(views, hideCounts);

  return (
    <div className="ii1-line-rail">
      <div className="ii1-line-rail__actions">
        <span className="ii1-post__action-wrap">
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
        <span className="ii1-post__action-wrap">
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
        </span>
        <span className="ii1-post__action-wrap">
          <button
            type="button"
            className="ii1-post__action"
            aria-label={II1_LINE_REPLY_VERB}
            title={II1_LINE_REPLY_VERB}
            onClick={onSeal}
          >
            <Ii1CommentIcon />
          </button>
          {sealLabel ? <span className="ii1-post__count">{sealLabel}</span> : null}
        </span>
        <span className="ii1-post__action-wrap">
          <button
            type="button"
            className={`ii1-post__action${reposted ? " is-on" : ""}`}
            aria-pressed={reposted}
            aria-label="Repost"
            title="Repost"
            onClick={onRepost}
          >
            <Ii1RepostIcon />
          </button>
          {repostLabel ? <span className="ii1-post__count">{repostLabel}</span> : null}
        </span>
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
        </span>
        {readLabel ? (
          <span className="ii1-line-rail__views" aria-label={`${readLabel} views`}>
            {readLabel}
          </span>
        ) : null}
        <button
          type="button"
          className="ii1-post__action"
          aria-label={II1_LINE_QUOTE_VERB}
          title={II1_LINE_QUOTE_VERB}
          onClick={onQuote}
        >
          <span className="ii1-line-rail__quote" aria-hidden>
            "
          </span>
        </button>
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
