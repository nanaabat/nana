"use client";

import { useCallback, useState } from "react";
import type { Ii1ShippedLine } from "@/lib/db/ii1-lines";
import {
  formatLineFeedTime,
  formatShippedLineMeta,
  II1_LINE_ADDON_COUNT,
  II1_LINE_CHAIN_LABEL,
  II1_LINE_REPLY_VERB,
} from "@/lib/ii1/shipped-lines";
import { parseLineWorkRef, workRefLabel } from "@/lib/ii1/line-work-ref";
import { sanitizeAvatarUrl } from "@/lib/profile/avatar-url";
import { Ii1ShipLineComposer } from "@/components/feed/Ii1ShipLineComposer";
import { apiErrorMessage } from "@/lib/api/client-error";

type Props = {
  line: Ii1ShippedLine;
  /** Show expiry / archive meta (Yours tab). */
  showMeta?: boolean;
  /** Allow expanding chain + add-on composer. */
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

function LineBody({ line, compact }: { line: Ii1ShippedLine; compact?: boolean }) {
  const work = parseLineWorkRef(line.body);
  const displayBody = work?.caption || line.body;
  return (
    <>
      {displayBody ? (
        <p className={`ii1-line-card__body${compact ? " is-compact" : ""}`}>{displayBody}</p>
      ) : null}
      {work ? (
        <a className="ii1-line-card__work" href={work.path}>
          Open {workRefLabel(work.kind)}
        </a>
      ) : null}
    </>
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
      {showStatus ? (
        <span className="ii1-line-card__status">{formatShippedLineMeta(line)}</span>
      ) : null}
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
  const [chainLoading, setChainLoading] = useState(false);
  const [chainError, setChainError] = useState<string | null>(null);
  const [replies, setReplies] = useState<Ii1ShippedLine[]>([]);
  const replyCount = line.replyCount ?? replies.length;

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
      className={`ii1-line-card${line.active ? "" : " is-inactive"}${compact ? " is-compact" : ""}`}
    >
      <LineAuthorHead line={line} showStatus={showMeta && !compact} />
      <LineBody line={line} compact={compact} />

      {showMeta && compact ? (
        <div className="ii1-line-card__meta">
          <span>{formatShippedLineMeta(line)}</span>
        </div>
      ) : null}

      <footer className="ii1-line-card__actions">
        {allowReply && line.active ? (
          <button
            type="button"
            className="ii1-line-card__action"
            onClick={() => {
              setReplyOpen((v) => !v);
              if (!chainOpen && replyCount > 0) {
                setChainOpen(true);
                if (replies.length === 0) void loadChain();
              }
            }}
          >
            {II1_LINE_REPLY_VERB}
          </button>
        ) : null}
        {replyCount > 0 ? (
          <button
            type="button"
            className="ii1-line-card__action ii1-line-card__action--muted"
            onClick={toggleChain}
            aria-expanded={chainOpen}
          >
            {II1_LINE_ADDON_COUNT(replyCount)}
          </button>
        ) : null}
        {onArchive && line.active ? (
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

      {chainOpen ? (
        <div className="ii1-line-card__chain" aria-label={II1_LINE_CHAIN_LABEL}>
          {chainLoading ? <p className="ii1-line-card__chain-hint">Loading chain…</p> : null}
          {chainError ? (
            <p className="ii1-line-card__chain-hint" role="alert">
              {chainError}
            </p>
          ) : null}
          {!chainLoading && replies.length === 0 && replyCount === 0 ? (
            <p className="ii1-line-card__chain-hint">No add-ons yet.</p>
          ) : null}
          <ul className="ii1-line-card__chain-list">
            {replies.map((reply) => (
              <li key={reply.id}>
                <Ii1LineCard line={reply} allowReply={false} compact />
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </article>
  );
}
