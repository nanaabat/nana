"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import type { Ii1ShippedLine } from "@/lib/db/ii1-lines";
import type { LineEngagementCounts } from "@/lib/db/ii1-line-engagement";
import {
  formatLineFeedTime,
  formatLineLiveRemaining,
  formatShippedLineMeta,
  II1_LINE_ADDON_COUNT,
  II1_LINE_ADDON_PLACEHOLDER,
  II1_LINE_ADDON_VERB,
  II1_LINE_CHAIN_LABEL,
  II1_LINE_FORK_VERB,
  II1_LINE_QUOTE_PLACEHOLDER,
  II1_LINE_REPLY_VERB,
  II1_LINE_SEAL_COUNT,
} from "@/lib/ii1/shipped-lines";
import { parseLineWorkRef } from "@/lib/ii1/line-work-ref";
import { lineProfileHref, pushLineProfile } from "@/lib/ii1/line-profile";
import { splitLineBodyMedia } from "@/lib/ii1/line-attach-media";
import {
  isAuthorLineAddon,
  partitionLineChainMoments,
  resolveAuthorAddonParentId,
  latestAuthorTextTip,
} from "@/lib/ii1/line-addon";
import { segmentMessageBody } from "@/lib/chat/mentions";
import { parseDmPostShare } from "@/lib/social/dm-post-link";
import { sanitizeAvatarUrl } from "@/lib/profile/avatar-url";
import { Ii1ShipLineComposer } from "@/components/feed/Ii1ShipLineComposer";
import { Ii1LineWorkEmbed } from "@/components/feed/Ii1LineWorkEmbed";
import { Ii1DmPostPreview } from "@/components/feed/Ii1DmPostPreview";
import { Ii1LineEngagementRail } from "@/components/feed/Ii1LineEngagementRail";
import { Ii1LineQuotedEmbed } from "@/components/feed/Ii1LineQuotedEmbed";
import { Ii1LineShareSheet } from "@/components/feed/Ii1LineShareSheet";
import { FollowHandleButton } from "@/components/feed/FollowHandleButton";
import { Ii1HeartIcon } from "@/components/feed/Ii1ActionIcons";
import { TimeMachineMark } from "@/components/feed/TimeMachineMark";
import { apiErrorMessage } from "@/lib/api/client-error";
import { lockBodyScroll } from "@/lib/ui/body-scroll-lock";

type Props = {
  line: Ii1ShippedLine;
  showMeta?: boolean;
  allowReply?: boolean;
  allowFork?: boolean;
  compact?: boolean;
  inChain?: boolean;
  initialChainOpen?: boolean;
  /** Ladder / feed: tap card body opens X-style detail + seals thread. */
  detailEnabled?: boolean;
  viewerHandle?: string | null;
  /** Root Drop author id (for in-chain Add on badges). */
  rootAuthorUserId?: string | null;
  /** When true and author is viewer, show Time Machine tick even if feed mark lagged. */
  viewerTimeMachineMark?: boolean;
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
  const { text: withoutMedia, media } = splitLineBodyMedia(line.body);
  const work = parseLineWorkRef(withoutMedia);
  const share = !work ? parseDmPostShare(withoutMedia) : null;
  if (!work && !share && !media.length) return null;
  return (
    <>
      {work ? <Ii1LineWorkEmbed work={work} /> : null}
      {share ? <Ii1DmPostPreview share={share} className="ii1-line-embed--dm" /> : null}
      {media.length > 0 ? (
        <ul className="ii1-line-card__media" aria-label="Attached media">
          {media.map((item, i) => (
            <li key={`${item.url}-${i}`} className="ii1-line-card__media-item">
              {item.kind === "video" ? (
                <video src={item.url} controls playsInline preload="metadata" />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={item.url} alt="" />
              )}
            </li>
          ))}
        </ul>
      ) : null}
    </>
  );
}

function LineBodyWithMentions({ text }: { text: string }) {
  const segments = segmentMessageBody(text);
  return (
    <>
      {segments.map((seg, i) => {
        if (seg.type !== "mention") {
          return <span key={`t-${i}`}>{seg.value}</span>;
        }
        return (
          <button
            key={`m-${i}-${seg.handle}`}
            type="button"
            className="ii1-line-card__mention"
            onClick={(e) => {
              e.stopPropagation();
              pushLineProfile(seg.handle);
            }}
          >
            {seg.value}
          </button>
        );
      })}
    </>
  );
}

function LineText({ line, compact }: { line: Ii1ShippedLine; compact?: boolean }) {
  const { text: withoutMedia, media } = splitLineBodyMedia(line.body);
  const work = parseLineWorkRef(withoutMedia);
  const share = parseDmPostShare(withoutMedia);
  const displayBody = work?.caption || share?.caption || withoutMedia;
  if (!displayBody?.trim() && media.length === 0) return null;
  if (!displayBody?.trim()) return null;
  return (
    <p className={`ii1-line-card__body${compact ? " is-compact" : ""}`}>
      <LineBodyWithMentions text={displayBody} />
    </p>
  );
}

function LineAuthorHead({
  line,
  showStatus,
  followSlot,
  showTimeMachineMark,
  showAddonBadge,
}: {
  line: Ii1ShippedLine;
  showStatus?: boolean;
  followSlot?: ReactNode;
  showTimeMachineMark?: boolean;
  showAddonBadge?: boolean;
}) {
  const src = sanitizeAvatarUrl(line.authorAvatarUrl);
  const name = line.authorDisplayName || line.authorHandle || "Someone";
  const handle = line.authorHandle;
  // LIVE remaining + relative age: tick for every author (not only own posts after ship).
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    if (line.expiryMode !== "24h" && !line.createdAt) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, [line.expiryMode, line.createdAt, line.expiresAt]);
  const now = new Date(nowMs);
  const liveRemaining =
    line.expiryMode === "24h" ? formatLineLiveRemaining(line, now) : null;
  const hasWork = Boolean(parseLineWorkRef(line.body) || parseDmPostShare(line.body));

  return (
    <header className="ii1-line-card__head">
      <button
        type="button"
        className="ii1-line-card__profile"
        onClick={(e) => {
          e.stopPropagation();
          if (handle) {
            // Same room as X/IG: Line username → that user's Line Profile (Yours), not Main Ladder /u.
            pushLineProfile(handle);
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
            {/* Time Machine black check (paid/beta/admin), not the LIVE countdown. */}
            {showTimeMachineMark ? <TimeMachineMark /> : null}
          </span>
          <span className="ii1-line-card__meta-row">
            {handle ? <span className="ii1-line-card__handle">@{handle.replace(/^@/, "")}</span> : null}
            <time className="ii1-line-card__time" dateTime={line.createdAt}>
              {formatLineFeedTime(line.createdAt, now)}
            </time>
          </span>
        </span>
      </button>
      <span className="ii1-line-card__badges">
        {followSlot}
        {line.forkFromLineId ? (
          <span className="ii1-line-card__fork-badge">{II1_LINE_FORK_VERB}</span>
        ) : null}
        {showAddonBadge ? (
          <span className="ii1-line-card__addon-badge">{II1_LINE_ADDON_VERB}</span>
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
          <span className="ii1-line-card__status">{formatShippedLineMeta(line, now)}</span>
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
  detailEnabled = false,
  viewerHandle = null,
  rootAuthorUserId = null,
  viewerTimeMachineMark = false,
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
  const [detailOpen, setDetailOpen] = useState(false);
  const [omgPop, setOmgPop] = useState(false);
  const [lovePop, setLovePop] = useState(false);
  const [followingAuthor, setFollowingAuthor] = useState(false);
  const [followKnown, setFollowKnown] = useState(false);
  const replyCount = line.replyCount ?? replies.length;
  const hasAttachment = Boolean(parseLineWorkRef(line.body) || parseDmPostShare(line.body));
  const showRail = !compact && line.active;
  const rootLineId = line.rootLineId ?? line.id;
  const viewerNorm = (viewerHandle || "").replace(/^@/, "").trim().toLowerCase();
  const authorNorm = (line.authorHandle || "").replace(/^@/, "").trim().toLowerCase();
  const isOwnAuthor = Boolean(viewerNorm && authorNorm && viewerNorm === authorNorm);
  const chainRootAuthorId = rootAuthorUserId ?? (!inChain ? line.userId : null);
  /** Add on only on own Drop chain (never on a Seal tip inside someone else's root). */
  const isAuthorAddonMode =
    isOwnAuthor &&
    (!inChain || Boolean(chainRootAuthorId && chainRootAuthorId === line.userId));
  const showAddonBadge =
    inChain &&
    Boolean(chainRootAuthorId) &&
    isAuthorLineAddon(line, chainRootAuthorId);
  const { authorAddons } = partitionLineChainMoments(line, replies);
  const addonParentId =
    isAuthorAddonMode && !inChain
      ? resolveAuthorAddonParentId(line, replies)
      : line.id;
  const latestAddonTip =
    !inChain && authorAddons.length > 0 ? latestAuthorTextTip(line, replies) : null;
  const addonPreviewText = latestAddonTip
    ? (() => {
        const raw = splitLineBodyMedia(latestAddonTip.body || "").text.trim();
        if (!raw) return "";
        return raw.length > 100 ? `${raw.slice(0, 100)}…` : raw;
      })()
    : "";
  // Time Machine check: prefer author mark from feed API; own-only viewer fallback if attach lagged.
  const showTimeMachineMark =
    line.authorTimeMachineMark === true || (isOwnAuthor && viewerTimeMachineMark);
  const canFollow =
    Boolean(line.authorHandle) && !isOwnAuthor && (!followKnown || !followingAuthor);

  useEffect(() => {
    if (compact && !inChain) return;
    const hasCounts = typeof line.loves === "number" && typeof line.omg === "number";
    if (hasCounts || line.lovedByMe != null || line.omgByMe != null || line.repostedByMe != null) {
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
    }
    // Always fetch when Love/OMG totals were not attached so existing reactions show.
    if (hasCounts) return;
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch(`/api/ii1/lines/${encodeURIComponent(line.id)}/engagement`, {
          credentials: "include",
          cache: "no-store",
        });
        const data = await res.json().catch(() => ({}));
        if (cancelled || !res.ok) return;
        setEngagement((data as { engagement?: LineEngagementCounts }).engagement ?? null);
      } catch {
        /* optional */
      }
    })();
    return () => {
      cancelled = true;
    };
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

  useEffect(() => {
    if (!detailOpen || !line.authorHandle || isOwnAuthor) return;
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch(
          `/api/social/edge?handle=${encodeURIComponent(line.authorHandle!.replace(/^@/, ""))}`,
          { credentials: "include", cache: "no-store" },
        );
        const data = await res.json().catch(() => ({}));
        if (cancelled || !res.ok) return;
        setFollowingAuthor((data as { following?: boolean }).following === true);
        setFollowKnown(true);
      } catch {
        /* optional */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [detailOpen, line.authorHandle, isOwnAuthor]);

  useEffect(() => {
    if (!detailOpen) return;
    return lockBodyScroll();
  }, [detailOpen]);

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

  const triggerOmg = () => {
    const next = !(engagement?.omgByMe ?? line.omgByMe);
    void patchEngagement({ omg: next });
    if (next) {
      setOmgPop(true);
      window.setTimeout(() => setOmgPop(false), 700);
    }
  };

  const triggerLove = () => {
    const next = !(engagement?.lovedByMe ?? line.lovedByMe);
    void patchEngagement({ love: next });
    if (next) {
      setLovePop(true);
      window.setTimeout(() => setLovePop(false), 700);
    }
  };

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

  const openDetail = () => {
    if (!detailEnabled || inChain || compact) return;
    setDetailOpen(true);
    setChainOpen(true);
    if (replies.length === 0) void loadChain();
  };

  const closeDetail = () => {
    setDetailOpen(false);
  };

  const followSlot =
    detailOpen && canFollow && line.authorHandle ? (
      <FollowHandleButton
        handle={line.authorHandle.replace(/^@/, "")}
        initialFollowing={followingAuthor}
        signedIn
        variant="inline"
        loginNext={lineProfileHref(line.authorHandle)}
        onFollowingChange={(next) => {
          setFollowingAuthor(next);
          setFollowKnown(true);
        }}
      />
    ) : null;

  const cardInner = (
    <>
      {omgPop ? (
        <span className="ii1-line-card__omg-pop" aria-hidden>
          OMG
        </span>
      ) : null}
      {lovePop ? (
        <span className="ii1-line-card__love-pop" aria-hidden>
          <Ii1HeartIcon filled />
        </span>
      ) : null}
      <div className="ii1-line-card__brand" aria-hidden>
        Line
      </div>
      <LineAuthorHead
        line={line}
        showStatus={showMeta && !compact}
        followSlot={detailOpen ? followSlot : null}
        showTimeMachineMark={showTimeMachineMark}
        showAddonBadge={showAddonBadge}
      />
      {line.quotedLine ? <Ii1LineQuotedEmbed line={line.quotedLine} /> : null}
      <LineText line={line} compact={compact} />
      {!inChain && (authorAddons.length > 0 || (isOwnAuthor && replyCount > 0)) ? (
        <button
          type="button"
          className="ii1-line-card__tm-teaser"
          onClick={(e) => {
            e.stopPropagation();
            setChainOpen(true);
            if (replies.length === 0 && replyCount > 0) void loadChain();
          }}
        >
          Time Machine ·{" "}
          {authorAddons.length > 0
            ? II1_LINE_ADDON_COUNT(authorAddons.length)
            : II1_LINE_SEAL_COUNT(replyCount)}
          {addonPreviewText ? (
            <span className="ii1-line-card__tm-teaser-preview">{addonPreviewText}</span>
          ) : null}
        </button>
      ) : null}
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
          sealVerb={isAuthorAddonMode ? II1_LINE_ADDON_VERB : II1_LINE_REPLY_VERB}
          onLove={triggerLove}
          onOmg={triggerOmg}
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

      {(onArchive || onPin) && line.active && !compact && !detailOpen ? (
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
            sourceLine={line}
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
            replyToLineId={addonParentId}
            authorAddon={isAuthorAddonMode}
            placeholder={
              isAuthorAddonMode ? II1_LINE_ADDON_PLACEHOLDER : `${II1_LINE_REPLY_VERB}…`
            }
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
            sourceLine={line}
            viewerHandle={viewerHandle}
            onShipped={() => {
              setForkOpen(false);
              onChanged?.();
            }}
          />
        </div>
      ) : null}

      {!inChain && (chainOpen || replyCount > 0 || detailOpen) ? (
        <div className="ii1-line-card__chain ii1-line-seal-timeline" aria-label={II1_LINE_CHAIN_LABEL}>
          {replyCount > 0 && !detailOpen ? (
            <button type="button" className="ii1-line-card__chain-toggle" onClick={toggleChain}>
              {chainOpen ? "Hide" : "Show"} {II1_LINE_SEAL_COUNT(replyCount)}
            </button>
          ) : null}
          {detailOpen ? (
            <p className="ii1-line-card__chain-title">
              {II1_LINE_CHAIN_LABEL}
              {replyCount > 0 ? ` · ${II1_LINE_SEAL_COUNT(replyCount)}` : ""}
            </p>
          ) : null}
          {chainOpen ? (
            <>
              {chainLoading ? <p className="ii1-line-card__chain-hint">Loading chain…</p> : null}
              {chainError ? (
                <p className="ii1-line-card__chain-hint" role="alert">
                  {chainError}
                </p>
              ) : null}
              {!chainLoading && replies.length === 0 ? (
                <p className="ii1-line-card__chain-hint">
                  {isOwnAuthor
                    ? "No add-ons yet. Add on to evolve this Line. Prior text stays for Time Machine."
                    : `No seals yet. ${II1_LINE_REPLY_VERB} to start the conversation.`}
                </p>
              ) : null}
              <ul className="ii1-line-card__chain-list">
                {replies.map((reply) => {
                  const replyIsAddon = isAuthorLineAddon(reply, line.userId);
                  return (
                  <li
                    key={reply.id}
                    className={`ii1-line-seal-timeline__node${replyIsAddon ? " is-addon" : ""}`}
                  >
                    <span className="ii1-line-seal-timeline__dot" aria-hidden />
                    <span className="ii1-line-seal-timeline__time">{formatLineFeedTime(reply.createdAt)}</span>
                    <Ii1LineCard
                      line={reply}
                      allowReply
                      allowFork={false}
                      inChain
                      compact={false}
                      viewerHandle={viewerHandle}
                      rootAuthorUserId={line.userId}
                      onChanged={() => void loadChain()}
                    />
                  </li>
                  );
                })}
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
          viewerSignedIn={Boolean(viewerHandle)}
        />
      ) : null}
    </>
  );

  return (
    <>
      <article
        className={`ii1-line-card${line.active ? "" : " is-inactive"}${compact ? " is-compact" : ""}${
          inChain ? " is-in-chain" : ""
        }${hasAttachment ? " has-work" : ""}${detailEnabled && !inChain ? " is-tappable" : ""}${
          detailOpen ? " is-detail-open" : ""
        }`}
        id={!inChain ? `ii1-line-${line.id}` : undefined}
        onClick={(e) => {
          if (!detailEnabled || inChain || compact || detailOpen) return;
          const t = e.target;
          if (!(t instanceof Element)) return;
          if (
            t.closest(
              "button, a, input, textarea, select, label, .ii1-line-rail, .ii1-line-card__reply-compose, .ii1-line-card__chain, .ii1-line-card__archive",
            )
          ) {
            return;
          }
          openDetail();
        }}
      >
        {detailOpen ? (
          <p className="ii1-line-card__detail-placeholder" aria-hidden>
            Open in detail…
          </p>
        ) : (
          cardInner
        )}
      </article>

      {detailOpen ? (
        <div className="ii1-line-detail" role="dialog" aria-modal="true" aria-label="Line detail">
          <div className="ii1-line-detail__panel">
            <header className="ii1-line-detail__bar">
              <button type="button" className="ii1-line-detail__back" onClick={closeDetail}>
                Back
              </button>
              <span className="ii1-line-detail__title">Line</span>
            </header>
            <div className="ii1-line-detail__scroll">
              <article
                className={`ii1-line-card is-detail${line.active ? "" : " is-inactive"}${
                  hasAttachment ? " has-work" : ""
                }`}
              >
                {cardInner}
              </article>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
