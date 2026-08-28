"use client";

import { useCallback, useEffect, useState } from "react";
import type { Ii1ShippedLine } from "@/lib/db/ii1-lines";
import type { LineEngagementCounts } from "@/lib/db/ii1-line-engagement";
import {
  formatLineFeedTime,
  formatLineLiveRemaining,
  formatShippedLineMeta,
  II1_LINE_CHAIN_LABEL,
  II1_LINE_QUOTE_PLACEHOLDER,
  II1_LINE_REPLY_VERB,
  II1_LINE_SEAL_COUNT,
} from "@/lib/ii1/shipped-lines";
import { parseLineWorkRef } from "@/lib/ii1/line-work-ref";
import { parseDmPostShare } from "@/lib/social/dm-post-link";
import { sanitizeAvatarUrl } from "@/lib/profile/avatar-url";
import { Ii1ShipLineComposer } from "@/components/feed/Ii1ShipLineComposer";
import { Ii1LineWorkEmbed } from "@/components/feed/Ii1LineWorkEmbed";
import { Ii1DmPostPreview } from "@/components/feed/Ii1DmPostPreview";
import { Ii1LineEngagementRail } from "@/components/feed/Ii1LineEngagementRail";
import { Ii1LineQuotedEmbed } from "@/components/feed/Ii1LineQuotedEmbed";
import { Ii1LineShareSheet } from "@/components/feed/Ii1LineShareSheet";
import { apiErrorMessage } from "@/lib/api/client-error";

type Props = {
  line: Ii1ShippedLine;
  showMeta?: boolean;
  allowReply?: boolean;
  compact?: boolean;
  onArchive?: (id: string) => void;
  archiving?: boolean;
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
            window.location.href = `/u/${encodeURIComponent(handle)}?tab=lines`;
          }
        }}
        disabled={!handle}
        aria-label={handle ? `${name}, view profile` : name}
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
          <strong className="ii1-line-card__name">{name}</strong>
          <time className="ii1-line-card__time" dateTime={line.createdAt}>
            {formatLineFeedTime(line.createdAt)}
          </time>
        </span>
      </button>
      <span className="ii1-line-card__badges">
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
  compact = false,
  onArchive,
  archiving = false,
  onChanged,
}: Props) {
  const [chainOpen, setChainOpen] = useState(false);
  const [replyOpen, setReplyOpen] = useState(false);
  const [quoteOpen, setQuoteOpen] = useState(false);
  const [chainLoading, setChainLoading] = useState(false);
  const [chainError, setChainError] = useState<string | null>(null);
  const [replies, setReplies] = useState<Ii1ShippedLine[]>([]);
  const [engagement, setEngagement] = useState<LineEngagementCounts | null>(null);
  const [shareOpen, setShareOpen] = useState(false);
  const replyCount = line.replyCount ?? replies.length;
  const hasAttachment = Boolean(parseLineWorkRef(line.body) || parseDmPostShare(line.body));

  useEffect(() => {
    if (compact) return;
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
  }, [line.id, compact]);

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

  const toggleChain = () => {
    const next = !chainOpen;
    setChainOpen(next);
    if (next && replies.length === 0 && replyCount > 0) {
      void loadChain();
    }
  };

  return (
    <article
      className={`ii1-line-card${line.active ? "" : " is-inactive"}${compact ? " is-compact" : ""}${hasAttachment ? " has-work" : ""}`}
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

      {!compact && line.active ? (
        <Ii1LineEngagementRail
          loved={engagement?.lovedByMe ?? line.lovedByMe ?? false}
          omg={engagement?.omgByMe ?? line.omgByMe ?? false}
          reposted={engagement?.repostedByMe ?? line.repostedByMe ?? false}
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
          onSeal={() => {
            setReplyOpen((v) => !v);
            setChainOpen(true);
            if (replies.length === 0 && replyCount > 0) void loadChain();
          }}
          onQuote={() => setQuoteOpen((v) => !v)}
          onSend={() => setShareOpen(true)}
          onFork={
            allowReply
              ? () => {
                  setReplyOpen(true);
                  setChainOpen(true);
                }
              : undefined
          }
        />
      ) : null}

      {compact ? (
        <footer className="ii1-line-card__actions">
          {replyCount > 0 ? (
            <span className="ii1-line-card__action ii1-line-card__action--muted">
              {II1_LINE_SEAL_COUNT(replyCount)}
            </span>
          ) : null}
        </footer>
      ) : null}

      {onArchive && line.active && !compact ? (
        <footer className="ii1-line-card__archive">
          <button
            type="button"
            className="ii1-line-card__action ii1-line-card__action--muted"
            disabled={archiving}
            onClick={() => onArchive(line.id)}
          >
            {archiving ? "…" : "Archive"}
          </button>
        </footer>
      ) : null}

      {quoteOpen && line.active ? (
        <div className="ii1-line-card__reply-compose">
          <Ii1ShipLineComposer
            variant="inline"
            quoteToLineId={line.id}
            placeholder={II1_LINE_QUOTE_PLACEHOLDER}
            onShipped={() => {
              setQuoteOpen(false);
              onChanged?.();
            }}
          />
        </div>
      ) : null}

      {replyOpen && line.active ? (
        <div className="ii1-line-card__reply-compose">
          <Ii1ShipLineComposer
            variant="inline"
            replyToLineId={line.id}
            placeholder={`${II1_LINE_REPLY_VERB}…`}
            onShipped={() => {
              setReplyOpen(false);
              setChainOpen(true);
              void loadChain();
              onChanged?.();
            }}
          />
        </div>
      ) : null}

      {chainOpen || replyCount > 0 ? (
        <div className="ii1-line-card__chain ii1-line-seal-timeline" aria-label={II1_LINE_CHAIN_LABEL}>
          {chainLoading ? <p className="ii1-line-card__chain-hint">Loading chain…</p> : null}
          {chainError ? (
            <p className="ii1-line-card__chain-hint" role="alert">
              {chainError}
            </p>
          ) : null}
          {!chainLoading && replies.length === 0 && replyCount === 0 ? (
            <p className="ii1-line-card__chain-hint">No seals yet. {II1_LINE_REPLY_VERB} to start the chain.</p>
          ) : null}
          <ul className="ii1-line-card__chain-list">
            {replies.map((reply) => (
              <li key={reply.id} className="ii1-line-seal-timeline__node">
                <span className="ii1-line-seal-timeline__dot" aria-hidden />
                <span className="ii1-line-seal-timeline__time">{formatLineFeedTime(reply.createdAt)}</span>
                <Ii1LineCard line={reply} allowReply={false} compact />
              </li>
            ))}
          </ul>
          {replyCount > 0 && !chainOpen ? (
            <button type="button" className="ii1-line-card__chain-toggle" onClick={toggleChain}>
              {chainOpen ? "Hide" : "Show"} {II1_LINE_SEAL_COUNT(replyCount)}
            </button>
          ) : null}
        </div>
      ) : null}

      {!compact ? (
        <Ii1LineShareSheet open={shareOpen} onClose={() => setShareOpen(false)} line={line} />
      ) : null}
    </article>
  );
}
