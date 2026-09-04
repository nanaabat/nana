"use client";

import { useCallback, useEffect, useState } from "react";
import type { Ii1ShippedLine } from "@/lib/db/ii1-lines";
import type { LineEngagementCounts } from "@/lib/db/ii1-line-engagement";
import {
  formatLineFeedTime,
  formatLineLiveRemaining,
  formatShippedLineMeta,
  II1_LINE_CHAIN_LABEL,
  II1_LINE_FORK_VERB,
  II1_LINE_QUOTE_PLACEHOLDER,
  II1_LINE_REPLY_VERB,
  II1_LINE_SEAL_COUNT,
} from "@/lib/ii1/shipped-lines";
import { parseLineWorkRef } from "@/lib/ii1/line-work-ref";
import { lineProfileHref } from "@/lib/ii1/line-profile";
import { parseDmPostShare } from "@/lib/social/dm-post-link";
import { sanitizeAvatarUrl } from "@/lib/profile/avatar-url";
import { Ii1ShipLineComposer } from "@/components/feed/Ii1ShipLineComposer";
import { Ii1LineWorkEmbed } from "@/components/feed/Ii1LineWorkEmbed";
import { Ii1DmPostPreview } from "@/components/feed/Ii1DmPostPreview";
import { Ii1LineEngagementRail } from "@/components/feed/Ii1LineEngagementRail";
import { Ii1LineQuotedEmbed } from "@/components/feed/Ii1LineQuotedEmbed";
import { Ii1LineShareSheet } from "@/components/feed/Ii1LineShareSheet";
import { TimeMachineMark } from "@/components/feed/TimeMachineMark";
import { apiErrorMessage } from "@/lib/api/client-error";

type Props = {
  line: Ii1ShippedLine;
  showMeta?: boolean;
  allowReply?: boolean;
  allowFork?: boolean;
  compact?: boolean;
  inChain?: boolean;
  initialChainOpen?: boolean;
  viewerHandle?: string | null;
  onArchive?: (id: string) => void;
  archiving?: boolean;
  onPin?: (id: string) => void;
  pinned?: boolean;
  onChanged?: () => void;
};

function peerInitials(name: string): string {
  return name
    .split(/\s+/)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function LineWorkAttachment({ line }: { line: Ii1ShippedLine }) {
  const work = parseLineWorkRef(line.body);
  if (work) return <Ii1LineWorkEmbed work={work} />;
  const share = parseDmPostShare(line.body);
  if (share) return <Ii1DmPostPreview share={share} className="ii1-line-embed--dm" />;
  return null;
}

function LineText({ line, compact }: { line: Ii1ShippedLine; compact?: boolean }) {
  const work = parseLineWorkRef(line.body);
  const share = parseDmPostShare(line.body);
  const displayBody = work?.caption || share?.caption || line.body;
  if (!displayBody?.trim()) return null;
  return (
    <p className={`ii1-line-card__body${compact ? " is-compact" : ""}`}>{displayBody}</p>
  );
}

function LineAuthorHead({
  line,
  showStatus,
}: {
  line: Ii1ShippedLine;
  showStatus?: boolean;
}) {
  const src = sanitizeAvatarUrl(line.authorAvatarUrl);
  const name = line.authorDisplayName || line.authorHandle || "Someone";
  const handle = line.authorHandle;
  const liveRemaining = line.expiryMode === "24h" ? formatLineLiveRemaining(line) : null;
  const hasWork = Boolean(parseLineWorkRef(line.body) || parseDmPostShare(line.body));

  return (
    <header className="ii1-line-card__head">
      <button
        type="button"
        className="ii1-line-card__profile"
        onClick={() => {
          if (handle) {
            // Stay in Line: open Line profile (Yours surface), not II.I /u.
            window.location.href = lineProfileHref(handle);
          }
        }}
        disabled={!handle}
        aria-label={handle ? `${name}, view Line profile` : name}
      >
        <span className="ii1-msgs__avatar" aria-hidden>
          {src ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={src} alt="" />
          ) : (
            <span className="ii1-msgs__avatar-fallback">{peerInitials(name)}</span>
          )}
        </span>
        <span className="ii1-line-card__identity">
          <span className="ii1-line-card__name-row">
            <strong className="ii1-line-card__name">{name}</strong>
            {line.authorTimeMachineMark ? <TimeMachineMark /> : null}
          </span>
          <time className="ii1-line-card__time" dateTime={line.createdAt}>
            {formatLineFeedTime(line.createdAt)}
          </time>
        </span>
      </button>
      <span className="ii1-line-card__badges">
        {line.forkFromLineId ? (
          <span className="ii1-line-card__fork-badge">{II1_LINE_FORK_VERB}</span>
        ) : null}
        {liveRemaining ? (
          <span className="ii1-line-card__live" title="24h Line">
            Live · {liveRemaining}
          </span>
        ) : null}
        {hasWork && !showStatus ? (
          <span className="ii1-line-card__work-badge">Tied to work</span>
        ) : null}
        {showStatus ? (
          <span className="ii1-line-card__status">{formatShippedLineMeta(line)}</span>
        ) : null}
      </span>
    </header>
  );
}

export function Ii1LineCard({
  line,
  showMeta = false,
  allowReply = true,
  allowFork = true,
  compact = false,
  inChain = false,
  initialChainOpen = false,
  viewerHandle = null,
  onArchive,
  archiving = false,
  onPin,
  pinned = false,
  onChanged,
}: Props) {
  const [chainOpen, setChainOpen] = useState(initialChainOpen);
  const [replyOpen, setReplyOpen] = useState(false);
  const [forkOpen, setForkOpen] = useState(false);
  const [quoteOpen, setQuoteOpen] = useState(false);
  const [chainLoading, setChainLoading] = useState(false);
  const [chainError, setChainError] = useState<string | null>(null);
  const [replies, setReplies] = useState<Ii1ShippedLine[]>([]);
  const [engagement, setEngagement] = useState<LineEngagementCounts | null>(null);
  const [shareOpen, setShareOpen] = useState(false);
  const replyCount = line.replyCount ?? replies.length;
  const hasAttachment = Boolean(parseLineWorkRef(line.body) || parseDmPostShare(line.body));
  const showRail = !compact && line.active;
  const rootLineId = line.rootLineId ?? line.id;

  useEffect(() => {
    if (compact && !inChain) return;
    // Feed already batched engagement (X-style). Skip per-card pool hits.
    if (
      line.loves != null ||
      line.omg != null ||
      line.lovedByMe != null ||
      line.omgByMe != null ||
      line.repostedByMe != null
    ) {
      setEngagement({
        loves: line.loves ?? 0,
        omg: line.omg ?? 0,
        reposts: line.reposts ?? 0,
        views: line.views ?? 0,
        saves: 0,
        lovedByMe: line.lovedByMe ?? false,
        omgByMe: line.omgByMe ?? false,
        repostedByMe: line.repostedByMe ?? false,
        savedByMe: false,
      });
      return;
    }
    void (async () => {
      try {
        const res = await fetch(`/api/ii1/lines/${encodeURIComponent(line.id)}/engagement`, {
          credentials: "include",
          cache: "no-store",
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok) {
          setEngagement((data as { engagement?: LineEngagementCounts }).engagement ?? null);
        }
      } catch {
        /* optional */
      }
    })();
  }, [
    line.id,
    compact,
    inChain,
    line.loves,
    line.omg,
    line.reposts,
    line.views,
    line.lovedByMe,
    line.omgByMe,
    line.repostedByMe,
  ]);

  async function patchEngagement(patch: Record<string, boolean>) {
    const res = await fetch(`/api/ii1/lines/${encodeURIComponent(line.id)}/engagement`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(apiErrorMessage(data, "Could not update"));
    setEngagement((data as { engagement?: LineEngagementCounts }).engagement ?? null);
  }

  const loadChain = useCallback(async () => {
    setChainLoading(true);
    setChainError(null);
    try {
      const res = await fetch(
        `/api/ii1/lines?scope=chain&lineId=${encodeURIComponent(line.id)}`,
        { credentials: "include", cache: "no-store" },
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(apiErrorMessage(data, "Could not load chain"));
      setReplies((data as { replies?: Ii1ShippedLine[] }).replies ?? []);
    } catch (e) {
      setChainError(e instanceof Error ? e.message : "Could not load chain");
      setReplies([]);
    } finally {
      setChainLoading(false);
    }
  }, [line.id]);

  useEffect(() => {
    if (!initialChainOpen || inChain) return;
    if (replies.length === 0 && replyCount > 0) void loadChain();
  }, [initialChainOpen, inChain, replies.length, replyCount, loadChain]);

  const toggleChain = () => {
    const next = !chainOpen;
    setChainOpen(next);
    if (next && replies.length === 0 && replyCount > 0) {
      void loadChain();
    }
  };

  const openSeal = () => {
    setReplyOpen((v) => !v);
    setForkOpen(false);
    setQuoteOpen(false);
    if (!chainOpen) setChainOpen(true);
    if (replies.length === 0 && replyCount > 0) void loadChain();
  };

  const openFork = () => {
    setForkOpen((v) => !v);
    setReplyOpen(false);
    setQuoteOpen(false);
  };

  return (
    <article
      className={`ii1-line-card${line.active ? "" : " is-inactive"}${compact ? " is-compact" : ""}${inChain ? " is-in-chain" : ""}${hasAttachment ? " has-work" : ""}`}
      id={!inChain ? `ii1-line-${line.id}` : undefined}
    >
      <div className="ii1-line-card__brand" aria-hidden>
        Line
      </div>
      <LineAuthorHead line={line} showStatus={showMeta && !compact} />
      {line.quotedLine ? <Ii1LineQuotedEmbed line={line.quotedLine} /> : null}
      <LineText line={line} compact={compact} />
      <LineWorkAttachment line={line} />

      {showMeta && compact ? (
        <div className="ii1-line-card__meta">
          <span>{formatShippedLineMeta(line)}</span>
        </div>
      ) : null}

      {showRail ? (
        <Ii1LineEngagementRail
          loved={engagement?.lovedByMe ?? line.lovedByMe ?? false}
          omg={engagement?.omgByMe ?? line.omgByMe ?? false}
          reposted={engagement?.repostedByMe ?? line.repostedByMe ?? false}
          saved={engagement?.savedByMe ?? false}
          loves={engagement?.loves ?? line.loves ?? 0}
          omgCount={engagement?.omg ?? line.omg ?? 0}
          reposts={engagement?.reposts ?? line.reposts ?? 0}
          views={engagement?.views ?? line.views ?? 0}
          sealCount={replyCount}
          onLove={() => void patchEngagement({ love: !(engagement?.lovedByMe ?? line.lovedByMe) })}
          onOmg={() => void patchEngagement({ omg: !(engagement?.omgByMe ?? line.omgByMe) })}
          onRepost={() =>
            void patchEngagement({ repost: !(engagement?.repostedByMe ?? line.repostedByMe) })
          }
          onSave={() => void patchEngagement({ save: !(engagement?.savedByMe ?? false) })}
          onSeal={openSeal}
          onQuote={() => {
            setQuoteOpen((v) => !v);
            setReplyOpen(false);
            setForkOpen(false);
          }}
          onSend={() => setShareOpen(true)}
          onFork={allowFork ? openFork : undefined}
        />
      ) : null}

      {compact && replyCount > 0 && !chainOpen ? (
        <footer className="ii1-line-card__actions">
          <button type="button" className="ii1-line-card__action" onClick={toggleChain}>
            {II1_LINE_SEAL_COUNT(replyCount)}
          </button>
        </footer>
      ) : null}

      {(onArchive || onPin) && line.active && !compact ? (
        <footer className="ii1-line-card__archive">
          {onPin ? (
            <button
              type="button"
              className={`ii1-line-card__action ii1-line-card__action--muted${
                pinned ? " is-pinned" : ""
              }`}
              onClick={() => onPin(line.id)}
            >
              {pinned ? "Unpin" : "Pin"}
            </button>
          ) : null}
          {onArchive ? (
            <button
              type="button"
              className="ii1-line-card__action ii1-line-card__action--muted"
              disabled={archiving}
              onClick={() => onArchive(line.id)}
            >
              {archiving ? "…" : "Archive"}
            </button>
          ) : null}
        </footer>
      ) : null}

      {quoteOpen && line.active ? (
        <div className="ii1-line-card__reply-compose">
          <Ii1ShipLineComposer
            variant="inline"
            quoteToLineId={line.id}
            placeholder={II1_LINE_QUOTE_PLACEHOLDER}
            viewerHandle={viewerHandle}
            onShipped={() => {
              setQuoteOpen(false);
              onChanged?.();
            }}
          />
        </div>
      ) : null}

      {replyOpen && line.active && allowReply ? (
        <div className="ii1-line-card__reply-compose ii1-line-card__reply-compose--seal">
          <Ii1ShipLineComposer
            variant="inline"
            replyToLineId={line.id}
            placeholder={`${II1_LINE_REPLY_VERB}…`}
            viewerHandle={viewerHandle}
            onShipped={() => {
              setReplyOpen(false);
              setChainOpen(true);
              void loadChain();
              onChanged?.();
            }}
          />
        </div>
      ) : null}

      {forkOpen && line.active && allowFork ? (
        <div className="ii1-line-card__reply-compose ii1-line-card__reply-compose--fork">
          <Ii1ShipLineComposer
            variant="inline"
            forkFromLineId={line.id}
            forkFromHandle={line.authorHandle ?? null}
            viewerHandle={viewerHandle}
            onShipped={() => {
              setForkOpen(false);
              onChanged?.();
            }}
          />
        </div>
      ) : null}

      {!inChain && (chainOpen || replyCount > 0) ? (
        <div className="ii1-line-card__chain ii1-line-seal-timeline" aria-label={II1_LINE_CHAIN_LABEL}>
          {replyCount > 0 ? (
            <button type="button" className="ii1-line-card__chain-toggle" onClick={toggleChain}>
              {chainOpen ? "Hide" : "Show"} {II1_LINE_SEAL_COUNT(replyCount)}
            </button>
          ) : null}
          {chainOpen ? (
            <>
              {chainLoading ? <p className="ii1-line-card__chain-hint">Loading chain…</p> : null}
              {chainError ? (
                <p className="ii1-line-card__chain-hint" role="alert">
                  {chainError}
                </p>
              ) : null}
              {!chainLoading && replies.length === 0 && replyCount === 0 ? (
                <p className="ii1-line-card__chain-hint">
                  No seals yet. {II1_LINE_REPLY_VERB} to start the chain.
                </p>
              ) : null}
              <ul className="ii1-line-card__chain-list">
                {replies.map((reply) => (
                  <li key={reply.id} className="ii1-line-seal-timeline__node">
                    <span className="ii1-line-seal-timeline__dot" aria-hidden />
                    <span className="ii1-line-seal-timeline__time">{formatLineFeedTime(reply.createdAt)}</span>
                    <Ii1LineCard
                      line={reply}
                      allowReply
                      allowFork={false}
                      inChain
                      compact={false}
                      viewerHandle={viewerHandle}
                      onChanged={() => void loadChain()}
                    />
                  </li>
                ))}
              </ul>
            </>
          ) : null}
        </div>
      ) : null}

      {!compact ? (
        <Ii1LineShareSheet
          open={shareOpen}
          onClose={() => setShareOpen(false)}
          line={line}
          rootLineId={rootLineId}
        />
      ) : null}
    </article>
  );
}
