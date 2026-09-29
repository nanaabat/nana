"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  isBrowserNotificationSupported,
  readBrowserNotifyEnabled,
  requestBrowserNotificationPermission,
  showBrowserChatNotification,
  writeBrowserNotifyEnabled,
} from "@/lib/chat/browser-notifications";
import { Ii1DmPostPreview } from "@/components/feed/Ii1DmPostPreview";
import { Ii1LineAttachSheet } from "@/components/feed/Ii1LineAttachSheet";
import { LineWaterDropIcon } from "@/components/feed/LineWaterDropIcon";
import { ii1WelcomeHref } from "@/lib/ii1/welcome-href";
import {
  II1_LINE_ATTACH_MAX_ITEMS,
  joinLineBodyMedia,
  splitLineBodyMedia,
  type Ii1LineAttachItem,
} from "@/lib/ii1/line-attach-media";
import { sanitizeAvatarUrl } from "@/lib/profile/avatar-url";
import { parseDmPostShare } from "@/lib/social/dm-post-link";
import { apiErrorMessage } from "@/lib/api/client-error";
import {
  bootstrapE2eKeys,
  decryptE2eBody,
  encryptE2eForPeer,
  fetchPeerE2ePublicKey,
  type E2ePublicJwk,
} from "@/lib/chat/e2e-client";
import { isE2eEncryptedBody } from "@/lib/chat/e2e-envelope";
import { listAllowedDmReactionEmojis, dmReactionLabel } from "@/lib/ii1/dm-reactions";
import { lineProfileHref, pushLineProfile } from "@/lib/ii1/line-profile";
import {
  II1_LINE_CHAINS_COMPOSE_LABEL,
  II1_LINE_CHAINS_COMPOSE_PLACEHOLDER,
  II1_LINE_CHAINS_EMPTY_PANE,
  II1_LINE_CHAINS_FOLDER_DOUDS,
  II1_LINE_CHAINS_FOLDER_GENERAL,
  II1_LINE_CHAINS_FOLDER_LOUNGE,
  II1_LINE_CHAINS_FOLDER_PRIMARY,
  II1_LINE_CHAINS_FOLDER_REQUESTS,
  II1_LINE_CHAINS_FOLDER_TEAM,
  II1_LINE_CHAINS_FOLDER_VAULT,
  II1_LINE_CHAINS_LOUNGE_BOOK,
  II1_LINE_CHAINS_LOUNGE_KIT,
  II1_LINE_CHAINS_ROOM_DOUDS,
  II1_LINE_CHAINS_ROOM_LOUNGE,
  II1_LINE_CHAINS_ROOM_TEAM,
  II1_LINE_CHAINS_LABEL,
  II1_LINE_CHAINS_NEW_GROUP_LABEL,
  II1_LINE_CHAINS_NEW_LABEL,
  II1_LINE_CHAINS_SEARCH_PLACEHOLDER,
  II1_LINE_VERB,
  chainFolderEmptyCopy,
  chainFolderHint,
} from "@/lib/ii1/shipped-lines";
import {
  parseChronicleMomentChip,
  parsePinupLineChip,
  parseVaultChainThreadId,
  vaultChainThreadId,
} from "@/lib/projects/line";
import { cleanChainDisplayName } from "@/lib/projects/chain-display-name";
import {
  canComposeInChainFolder,
  chainKindBadge,
  chainKindFromThreadId,
  classifyChainFolder,
  folderForChainThreadId,
  parseGroupChainThreadId,
  type ChainInboxFolder,
  type ChainKind,
  type ChainMemberStatus,
} from "@/lib/projects/line-inbox";
import { linePreviewBody, lineReceiptForOwnMessage } from "@/lib/chat/line-privacy";
import {
  chainLogNeedsJump,
  displayChainBody,
  encodeChainReply,
  parseChainReply,
  snippetFromChainBody,
  type ChainReplyQuote,
} from "@/lib/projects/chain-reply";
import {
  chainShareFooter,
  chainShareInAppHref,
  chainShareKindLabel,
  isBareProcessPathCaption,
  parseChainShare,
  type ChainShareCard,
} from "@/lib/social/chain-share";

type Thread = {
  id: string;
  kind?: ChainKind;
  folder?: ChainInboxFolder;
  memberStatus?: ChainMemberStatus;
  isCreator?: boolean;
  pinnedToPrimary?: boolean;
  projectId?: string;
  memberCount?: number;
  peerUserId?: string;
  peerHandle: string;
  peerDisplayName: string;
  peerAvatarUrl?: string;
  lastBody?: string;
  lastAt?: string;
  lastSenderId?: string;
  updatedAt: string;
};

type Reaction = {
  emoji: string;
  count: number;
  reactedByMe: boolean;
};

type Message = {
  id: string;
  senderId: string;
  senderHandle?: string;
  senderDisplayName?: string;
  senderAvatarUrl?: string | null;
  body: string;
  createdAt: string;
  reactions?: Reaction[];
};

type ChainReplyTarget = Pick<ChainReplyQuote, "messageId" | "authorLabel" | "snippet">;

type ComposePeer = {
  handle: string;
  displayName: string;
  avatarUrl?: string | null;
};

type Props = {
  /** When lining someone else (not via Line tab), open/create a thread with this handle. */
  peerHandle?: string;
  /** Open this vault group chain (same messages as People → Vault chain). */
  vaultProjectId?: string;
  /** Open a chain by id (group, lounge, beta, vault, team). */
  focusChainId?: string;
  /** Deep-link folder (Lounge / Team / Vault) so worlds stay isolated. */
  initialFolder?: ChainInboxFolder;
  /** Stay in one folder. Used by Douds Lounge inside Doud Campus. */
  pinnedFolder?: ChainInboxFolder;
  /** Persist folder on the Line URL when the owner switches worlds. */
  onInboxFolderChange?: (folder: ChainInboxFolder) => void;
  /** Profile handle for owner-scoped inbox API (Line tab). */
  profileHandle?: string;
  isOwner: boolean;
  viewerSignedIn: boolean;
  /** Full-page /explore/line layout with integrated header. */
  layout?: "default" | "sheet";
  /** When true inside Ii1LineSurface: skip outer Line chrome, ship, and friends chips. */
  embedded?: boolean;
  /** When false, close the open chain so it cannot bleed onto Ladder / Yours / Worlds. */
  surfaceActive?: boolean;
};

function threadKind(thread: Thread | null | undefined, threadId?: string | null): ChainKind {
  if (thread?.kind) return thread.kind;
  return chainKindFromThreadId(threadId || thread?.id) || "direct";
}

function hideReactionsForThread(thread: Thread | null | undefined, threadId?: string | null): boolean {
  const kind = threadKind(thread, threadId);
  /* Vault chain keeps Chronicle chips instead of Love/OMG/Fork. */
  return kind === "vault";
}

function threadFolder(thread: Thread): ChainInboxFolder {
  if (thread.folder) return thread.folder;
  return classifyChainFolder({
    kind: threadKind(thread, thread.id),
    memberStatus: thread.memberStatus ?? "accepted",
    pinnedToPrimary: thread.pinnedToPrimary,
    isCreator: thread.isCreator,
  });
}

function ChainShareCardBubble({ card }: { card: ChainShareCard }) {
  const foot = chainShareFooter(card);
  const href = chainShareInAppHref(card);
  const avatar = sanitizeAvatarUrl(card.avatarUrl);
  const caption =
    card.caption && !isBareProcessPathCaption(card.caption) ? card.caption : null;
  return (
    <a className="ii1-msgs__share-card" href={href}>
      <span className="ii1-msgs__share-card-head">
        <span className="ii1-msgs__share-card-avatar">
          {avatar ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={avatar} alt="" />
          ) : (
            (card.authorName || card.handle || "?").slice(0, 1).toUpperCase()
          )}
        </span>
        <span className="ii1-msgs__share-card-who">{foot.title}</span>
        <span className="ii1-msgs__share-card-kind">{chainShareKindLabel(card.kind)}</span>
      </span>
      {caption ? <span className="ii1-msgs__share-card-caption">{caption}</span> : null}
      {card.mediaUrl ? (
        <span className="ii1-msgs__share-card-media">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={card.mediaUrl} alt="" />
          {card.mediaIsVideo ? <span className="ii1-msgs__share-card-play">▶</span> : null}
        </span>
      ) : (
        <span className="ii1-msgs__share-card-media ii1-msgs__share-card-media--ph" aria-hidden>
          <span className="ii1-msgs__share-card-fallback">{chainShareKindLabel(card.kind)}</span>
        </span>
      )}
      <span className="ii1-msgs__share-card-foot">
        <span className="ii1-msgs__share-card-foot-title">{foot.title}</span>
        <span className="ii1-msgs__share-card-foot-dest">{foot.destination}</span>
      </span>
    </a>
  );
}

function vaultProjectIdFromThread(threadId: string | null | undefined, threads: Thread[]): string | null {
  const parsed = parseVaultChainThreadId(threadId);
  if (parsed) return parsed;
  const hit = threads.find((t) => t.id === threadId);
  return hit?.kind === "vault" ? String(hit.projectId || "").trim() || null : null;
}

function mapVaultChatToMessages(
  rows: Array<{
    id?: string;
    author_id?: string;
    author_display_name?: string;
    author_handle?: string;
    author_avatar_url?: string | null;
    body?: string;
    created_at?: string;
  }>,
): Message[] {
  return rows.map((row) => ({
    id: String(row.id || ""),
    senderId: String(row.author_id || ""),
    senderDisplayName: String(row.author_display_name || "").trim() || undefined,
    senderHandle: row.author_handle ? String(row.author_handle) : undefined,
    senderAvatarUrl: row.author_avatar_url ?? undefined,
    body: String(row.body || ""),
    createdAt: String(row.created_at || ""),
  }));
}

const READ_STORAGE_KEY = "ii1-msgs-read-v2";

function readMapFromStorage(): Map<string, string> {
  if (typeof window === "undefined") return new Map();
  try {
    const raw =
      localStorage.getItem(READ_STORAGE_KEY) ||
      sessionStorage.getItem("ii1-msgs-read-v1");
    if (!raw) return new Map();
    const parsed = JSON.parse(raw) as Record<string, string>;
    return new Map(Object.entries(parsed).filter(([k, v]) => Boolean(k && v)));
  } catch {
    return new Map();
  }
}

function writeMapToStorage(map: Map<string, string>) {
  if (typeof window === "undefined") return;
  try {
    const json = JSON.stringify(Object.fromEntries(map));
    localStorage.setItem(READ_STORAGE_KEY, json);
    sessionStorage.setItem("ii1-msgs-read-v1", json);
  } catch {
    /* ignore quota */
  }
}

function mergeReadCursors(
  map: Map<string, string>,
  cursors: Record<string, string> | null | undefined,
): boolean {
  if (!cursors || typeof cursors !== "object") return false;
  let changed = false;
  for (const [id, at] of Object.entries(cursors)) {
    if (!id || !at) continue;
    const prev = map.get(id);
    if (!prev || new Date(at).getTime() > new Date(prev).getTime()) {
      map.set(id, at);
      changed = true;
    }
  }
  return changed;
}

const REACTION_EMOJIS = listAllowedDmReactionEmojis();

function formatThreadListTime(iso?: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const now = new Date();
  const sameDay = d.toDateString() === now.toDateString();
  const diffMs = now.getTime() - d.getTime();
  const diffDays = Math.floor(diffMs / 86_400_000);
  if (sameDay) {
    return d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  }
  if (diffDays < 7) {
    return d.toLocaleDateString(undefined, { weekday: "short" });
  }
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function peerInitials(name: string): string {
  return name
    .split(/\s+/)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function isLineImageBody(body: string): boolean {
  const t = body.trim();
  if (!t || t.includes("\n") || t.includes(" ")) return false;
  if (t.startsWith("/api/moments/media?")) return true;
  if (/^https?:\/\/.+\.(png|jpe?g|webp|gif)(\?|$)/i.test(t)) return true;
  return false;
}

function isMultiAuthorThread(thread: Thread | null | undefined, threadId?: string | null): boolean {
  const kind = threadKind(thread, threadId);
  return (
    kind === "group" ||
    kind === "vault" ||
    kind === "lounge" ||
    kind === "beta" ||
    kind === "douds" ||
    kind === "team"
  );
}

function senderInfoForMessage(
  message: Message,
  viewerId: string | null,
  thread: Thread | null,
): { displayName: string; handle?: string; avatarUrl?: string | null } {
  if (message.senderId === viewerId) {
    return { displayName: "You" };
  }
  const kind = threadKind(thread, thread?.id);
  if (kind === "direct") {
    return {
      displayName: thread?.peerDisplayName || thread?.peerHandle || "Them",
      handle: thread?.peerHandle,
      avatarUrl: thread?.peerAvatarUrl,
    };
  }
  return {
    displayName: message.senderDisplayName || message.senderHandle || "Member",
    handle: message.senderHandle,
    avatarUrl: message.senderAvatarUrl,
  };
}

function authorLabelForMessage(
  message: Message,
  viewerId: string | null,
  thread: Thread | null,
): string {
  const { displayName } = senderInfoForMessage(message, viewerId, thread);
  return displayName;
}

function snippetForReplyMessage(message: Message): string {
  const quote = parseChainReply(message.body);
  const raw = quote?.body ?? message.body;
  if (parseChainShare(raw) || parseDmPostShare(raw)) return "Shared a card";
  if (isLineImageBody(raw)) return "Photo";
  return snippetFromChainBody(displayChainBody(message.body));
}

function openLineProfile(handle?: string | null) {
  pushLineProfile(handle);
}

function MessageSenderRow({
  displayName,
  handle,
  avatarUrl,
}: {
  displayName: string;
  handle?: string;
  avatarUrl?: string | null;
}) {
  const src = sanitizeAvatarUrl(avatarUrl);
  const canOpen = Boolean(handle);
  return (
    <button
      type="button"
      className="ii1-msgs__bubble-sender"
      disabled={!canOpen}
      onClick={(e) => {
        e.stopPropagation();
        if (handle) openLineProfile(handle);
      }}
      onPointerDown={(e) => e.stopPropagation()}
      aria-label={handle ? `Open @${handle} on Line` : displayName}
    >
      <span className="ii1-msgs__avatar ii1-msgs__avatar--bubble" aria-hidden>
        {src ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={src} alt="" />
        ) : (
          <span className="ii1-msgs__avatar-fallback">{peerInitials(displayName)}</span>
        )}
      </span>
      <span className="ii1-msgs__bubble-sender-meta">
        <strong>{displayName}</strong>
        {handle ? <span>@{handle}</span> : null}
      </span>
    </button>
  );
}

function MessageBubble({
  message,
  viewerId,
  threadId,
  thread,
  vaultProjectId,
  hideReact = false,
  canReply = false,
  chainPos = "solo",
  waterDrop = false,
  onReact,
  onReply,
  onJumpToReply,
  receipt = "sent",
}: {
  message: Message;
  viewerId: string | null;
  threadId: string | null;
  thread: Thread | null;
  vaultProjectId?: string | null;
  hideReact?: boolean;
  canReply?: boolean;
  chainPos?: "root" | "mid" | "tip" | "solo";
  /** Just-dropped Line: water landing animation. */
  waterDrop?: boolean;
  onReact: (messageId: string, emoji: string, on: boolean) => void;
  onReply?: (target: ChainReplyTarget) => void;
  onJumpToReply?: (messageId: string) => void;
  receipt?: "sent" | "seen";
}) {
  const bodyForShare = useMemo(() => displayChainBody(message.body), [message.body]);
  const share = useMemo(
    () => parseChainShare(bodyForShare) || parseChainShare(message.body),
    [bodyForShare, message.body],
  );
  const legacyShare = useMemo(
    () => (!share ? parseDmPostShare(bodyForShare) || parseDmPostShare(message.body) : null),
    [bodyForShare, message.body, share],
  );
  const attached = useMemo(() => splitLineBodyMedia(bodyForShare), [bodyForShare]);
  const pinup = useMemo(
    () => (vaultProjectId ? parsePinupLineChip(message.body) : null),
    [vaultProjectId, message.body],
  );
  const moment = useMemo(
    () => (vaultProjectId ? parseChronicleMomentChip(message.body) : null),
    [vaultProjectId, message.body],
  );
  const vaultPlain = useMemo(() => {
    if (!pinup && !moment) return null;
    return message.body
      .split("\n")
      .filter(
        (l) =>
          !/^📌\s*Pinup\b/i.test(l) &&
          !/^📌\s*Office Hours\b/i.test(l) &&
          !/^📌\s*Chronicle\b/i.test(l) &&
          !/^line-pinup:/i.test(l) &&
          !/^line-moment:/i.test(l),
      )
      .join("\n")
      .trim();
  }, [pinup, moment, message.body]);
  const mine = message.senderId === viewerId;
  const showSender = isMultiAuthorThread(thread, threadId) && !mine;
  const sender = senderInfoForMessage(message, viewerId, thread);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [swipeDx, setSwipeDx] = useState(0);
  const swipeOrigin = useRef<{ x: number; y: number } | null>(null);
  const reactions = message.reactions ?? [];
  const hideReactRow = hideReact || Boolean(vaultProjectId);
  const replyQuote = useMemo(() => parseChainReply(message.body), [message.body]);

  const trySwipeReply = useCallback(
    (clientX: number, clientY: number) => {
      const origin = swipeOrigin.current;
      swipeOrigin.current = null;
      setSwipeDx(0);
      if (!origin || !canReply || !onReply) return;
      const dx = clientX - origin.x;
      const dy = clientY - origin.y;
      if (dx > -48 || Math.abs(dx) < Math.abs(dy)) return;
      onReply({
        messageId: message.id,
        authorLabel: authorLabelForMessage(message, viewerId, thread),
        snippet: snippetForReplyMessage(message),
      });
    },
    [canReply, message, onReply, thread, viewerId],
  );

  return (
    <div
      id={`ii1-chain-msg-${message.id}`}
      className={`ii1-msgs__bubble-wrap ii1-msgs__bubble-wrap--link ii1-msgs__bubble-wrap--chain-${chainPos}${mine ? " is-mine" : ""}${reactions.length > 0 ? " has-reacts" : ""}${waterDrop ? " is-water-drop" : ""}`}
      data-chain-pos={chainPos}
      onPointerDown={(e) => {
        if (!canReply || !onReply) return;
        if (e.pointerType === "mouse" && e.button !== 0) return;
        swipeOrigin.current = { x: e.clientX, y: e.clientY };
        setSwipeDx(0);
      }}
      onPointerMove={(e) => {
        const origin = swipeOrigin.current;
        if (!origin || !canReply || !onReply) return;
        const dx = e.clientX - origin.x;
        const dy = e.clientY - origin.y;
        if (Math.abs(dx) < Math.abs(dy)) return;
        setSwipeDx(Math.max(-72, Math.min(0, dx)));
      }}
      onPointerUp={(e) => trySwipeReply(e.clientX, e.clientY)}
      onPointerCancel={() => {
        swipeOrigin.current = null;
        setSwipeDx(0);
      }}
      style={
        swipeDx
          ? { transform: `translateX(${swipeDx}px)`, transition: "none" }
          : undefined
      }
    >
      <span className="ii1-msgs__chain-rail" aria-hidden>
        <span className="ii1-msgs__chain-rail-line" />
        <span className="ii1-msgs__chain-rail-node" title={
          chainPos === "root" ? "Top of chain" : chainPos === "tip" ? "Latest link" : chainPos === "mid" ? "Mid chain" : "Chain"
        } />
      </span>
      {showSender ? (
        <MessageSenderRow
          displayName={sender.displayName}
          handle={sender.handle}
          avatarUrl={sender.avatarUrl}
        />
      ) : null}
      {replyQuote ? (
        <button
          type="button"
          className="ii1-msgs__chain-quote"
          aria-label={`Jump to ${replyQuote.authorLabel}`}
          onClick={(e) => {
            e.stopPropagation();
            onJumpToReply?.(replyQuote.messageId);
          }}
          onPointerDown={(e) => e.stopPropagation()}
        >
          <span className="ii1-msgs__chain-quote-rail" aria-hidden />
          <span className="ii1-msgs__chain-quote-body">
            <span className="ii1-msgs__chain-quote-author">{replyQuote.authorLabel}</span>
            <span className="ii1-msgs__chain-quote-snippet">{replyQuote.snippet}</span>
          </span>
        </button>
      ) : null}
      <div className={`ii1-msgs__bubble ii1-msgs__bubble--link${mine ? " is-mine" : ""}`}>
        {share ? (
          <ChainShareCardBubble card={share} />
        ) : legacyShare ? (
          <Ii1DmPostPreview share={legacyShare} />
        ) : (
          <>
            {pinup && vaultProjectId ? (
              <a
                className="ii1-msgs__bubble-chip"
                href={`/projects/${encodeURIComponent(vaultProjectId)}?tab=office_hours&pinup=${encodeURIComponent(pinup.pinupId)}&line=thread`}
              >
                Office Hours · {pinup.title}
              </a>
            ) : null}
            {moment && vaultProjectId ? (
              <a
                className="ii1-msgs__bubble-chip"
                href={`/projects/${encodeURIComponent(vaultProjectId)}?tab=chronicle#state-${encodeURIComponent(moment.stateId)}`}
              >
                Chronicle · {moment.title}
              </a>
            ) : null}
            {(() => {
              const text = pinup || moment ? vaultPlain : attached.text;
              return text ? <p className="ii1-msgs__bubble-text">{text}</p> : null;
            })()}
            {attached.media.map((item) =>
              item.kind === "video" ? (
                // eslint-disable-next-line jsx-a11y/media-has-caption
                <video
                  key={item.url}
                  className="ii1-msgs__bubble-image"
                  src={item.url}
                  controls
                  playsInline
                />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={item.url} className="ii1-msgs__bubble-image" src={item.url} alt="" />
              ),
            )}
          </>
        )}
        <time className="ii1-msgs__bubble-time" dateTime={message.createdAt}>
          {new Date(message.createdAt).toLocaleString(undefined, {
            month: "short",
            day: "numeric",
            hour: "numeric",
            minute: "2-digit",
          })}
          {mine ? (
            <span
              className={`ii1-msgs__sent-tick${receipt === "seen" ? " is-seen" : ""}`}
              aria-label={receipt === "seen" ? "Seen" : "Sent"}
              title={receipt === "seen" ? "Seen" : "Sent"}
            >
              <svg width="13" height="9" viewBox="0 0 13 9" fill="none" aria-hidden>
                <path d="M1 4.5L4 7.5L9 1.5" stroke="currentColor" strokeWidth="1.55" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M5 4.5L8 7.5L13 1.5" stroke="currentColor" strokeWidth="1.55" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
          ) : null}
        </time>
      </div>
      {!hideReactRow || canReply ? (
      <div className="ii1-msgs__react-row">
        {!hideReactRow && reactions.length > 0 ? (
          <div className="ii1-msgs__react-chips" aria-label="Reactions">
            {reactions.map((r) => (
              <button
                key={r.emoji}
                type="button"
                className={`ii1-msgs__react-chip${r.reactedByMe ? " is-mine" : ""}`}
                disabled={!threadId || !viewerId}
                onClick={() => onReact(message.id, r.emoji, !r.reactedByMe)}
                aria-label={
                  r.reactedByMe ? `Remove ${r.emoji} reaction` : `Add ${r.emoji} reaction`
                }
              >
                <span aria-hidden>{r.emoji}</span>
                {r.count > 1 ? <span>{r.count}</span> : null}
              </button>
            ))}
          </div>
        ) : null}
        <div className="ii1-msgs__react-actions">
          {canReply && onReply ? (
            <button
              type="button"
              className="ii1-msgs__react-toggle ii1-msgs__reply-btn"
              aria-label="Reply"
              title="Reply"
              onClick={(e) => {
                e.stopPropagation();
                onReply({
                  messageId: message.id,
                  authorLabel: authorLabelForMessage(message, viewerId, thread),
                  snippet: snippetForReplyMessage(message),
                });
              }}
              onPointerDown={(e) => e.stopPropagation()}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden>
                <path
                  d="M9 14 4 9l5-5"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M20 20v-7a4 4 0 0 0-4-4H4"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
          ) : null}
          {!hideReactRow && threadId && viewerId ? (
            <>
            <button
              type="button"
              className="ii1-msgs__react-toggle"
              aria-expanded={pickerOpen}
              aria-label="Add reaction"
              onClick={() => setPickerOpen((v) => !v)}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden>
                <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.5" />
                <path
                  d="M8.5 14.2c1.1 1.2 2.7 1.9 3.5 1.9s2.4-.7 3.5-1.9"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                />
                <circle cx="9" cy="10" r="1" fill="currentColor" />
                <circle cx="15" cy="10" r="1" fill="currentColor" />
              </svg>
            </button>
            {pickerOpen ? (
              <div className="ii1-msgs__react-picker" role="listbox" aria-label="Choose reaction">
                {REACTION_EMOJIS.map((emoji) => {
                  const existing = reactions.find((r) => r.emoji === emoji);
                  const on = !(existing?.reactedByMe);
                  const label = dmReactionLabel(emoji);
                  return (
                    <button
                      key={emoji}
                      type="button"
                      role="option"
                      aria-selected={Boolean(existing?.reactedByMe)}
                      aria-label={label || emoji}
                      title={label || emoji}
                      onClick={() => {
                        onReact(message.id, emoji, on);
                        setPickerOpen(false);
                      }}
                    >
                      <span aria-hidden>{emoji}</span>
                      {label ? <span className="ii1-msgs__react-picker-label">{label}</span> : null}
                    </button>
                  );
                })}
              </div>
            ) : null}
            </>
          ) : null}
        </div>
      </div>
      ) : null}
    </div>
  );
}

function ThreadAvatar({ thread }: { thread: Thread }) {
  const label = thread.peerDisplayName || thread.peerHandle;
  const src = sanitizeAvatarUrl(thread.peerAvatarUrl);
  return (
    <span className="ii1-msgs__avatar" aria-hidden>
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" />
      ) : (
        <span className="ii1-msgs__avatar-fallback">{peerInitials(label)}</span>
      )}
    </span>
  );
}

export function Ii1ProfileMessages({
  peerHandle,
  vaultProjectId,
  focusChainId,
  initialFolder,
  pinnedFolder,
  onInboxFolderChange,
  profileHandle,
  isOwner,
  viewerSignedIn,
  layout = "default",
  embedded = false,
  surfaceActive = true,
}: Props) {
  const sheet = layout === "sheet";
  const [threads, setThreads] = useState<Thread[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [viewerId, setViewerId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [threadQuery, setThreadQuery] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [browserNotifyOn, setBrowserNotifyOn] = useState(false);
  const [composeOpen, setComposeOpen] = useState(false);
  const [attachOpen, setAttachOpen] = useState(false);
  const [attachTab, setAttachTab] = useState<"photos" | "posts" | "vaults" | "people">("photos");
  const [draftMedia, setDraftMedia] = useState<Ii1LineAttachItem[]>([]);
  const [composeQuery, setComposeQuery] = useState("");
  const [composePeers, setComposePeers] = useState<ComposePeer[]>([]);
  const [composeBusy, setComposeBusy] = useState<string | null>(null);
  const [inboxFolder, setInboxFolder] = useState<ChainInboxFolder>(pinnedFolder ?? initialFolder ?? "primary");
  const [loungeAccess, setLoungeAccess] = useState(false);
  const [doudsAccess, setDoudsAccess] = useState(false);
  const [teamAccess, setTeamAccess] = useState(false);
  const [peerReadAt, setPeerReadAt] = useState<string | null>(null);
  const [composeMode, setComposeMode] = useState<"direct" | "group">("direct");
  const [groupName, setGroupName] = useState("");
  const [groupMembers, setGroupMembers] = useState<ComposePeer[]>([]);
  const [groupBusy, setGroupBusy] = useState(false);
  const [replyTarget, setReplyTarget] = useState<ChainReplyTarget | null>(null);
  const [showJumpToLatest, setShowJumpToLatest] = useState(false);
  const [waterDropMessageId, setWaterDropMessageId] = useState<string | null>(null);
  const [waterDropFlight, setWaterDropFlight] = useState(false);
  const seenMessageIds = useRef<Set<string>>(new Set());
  const activeIdRef = useRef<string | null>(null);
  const viewerIdRef = useRef<string | null>(null);
  const threadsRef = useRef<Thread[]>([]);
  const readAtRef = useRef<Map<string, string>>(new Map());
  const logRef = useRef<HTMLDivElement | null>(null);
  const logEndRef = useRef<HTMLDivElement | null>(null);
  const composeInputRef = useRef<HTMLInputElement | null>(null);
  const stickToBottomRef = useRef(true);
  const [, bumpRead] = useState(0);
  /** Avoid re-POSTing /api/messages when callback identities churn. */
  const peerBootstrappedRef = useRef<string | null>(null);
  const peerE2eCacheRef = useRef<Map<string, E2ePublicJwk | null>>(new Map());
  const focusOpenedRef = useRef<string | null>(null);
  const lastInitialFolderRef = useRef<ChainInboxFolder | undefined>(initialFolder);

  const applyInboxFolder = useCallback(
    (folder: ChainInboxFolder) => {
      setInboxFolder(folder);
      setActiveId(null);
      setReplyTarget(null);
      onInboxFolderChange?.(folder);
    },
    [onInboxFolderChange],
  );

  useEffect(() => {
    if (!initialFolder) return;
    if (lastInitialFolderRef.current === initialFolder) return;
    lastInitialFolderRef.current = initialFolder;
    setInboxFolder(initialFolder);
    setActiveId(null);
  }, [initialFolder]);

  useEffect(() => {
    const hydrated = readMapFromStorage();
    if (hydrated.size === 0) return;
    readAtRef.current = hydrated;
    bumpRead((n) => n + 1);
  }, []);

  useEffect(() => {
    if (!viewerSignedIn) return;
    void bootstrapE2eKeys();
  }, [viewerSignedIn]);

  useEffect(() => {
    activeIdRef.current = activeId;
  }, [activeId]);

  useEffect(() => {
    setAttachOpen(false);
    setDraft("");
    setDraftMedia((prev) => {
      for (const m of prev) {
        if (m.previewUrl?.startsWith("blob:")) URL.revokeObjectURL(m.previewUrl);
      }
      return [];
    });
    setReplyTarget(null);
    setPeerReadAt(null);
  }, [activeId]);

  useEffect(() => {
    if (surfaceActive) return;
    setActiveId(null);
    setReplyTarget(null);
    setComposeOpen(false);
    setAttachOpen(false);
    setDraft("");
    setDraftMedia((prev) => {
      for (const m of prev) {
        if (m.previewUrl?.startsWith("blob:")) URL.revokeObjectURL(m.previewUrl);
      }
      return [];
    });
    setWaterDropMessageId(null);
    setWaterDropFlight(false);
  }, [surfaceActive]);

  useEffect(() => {
    viewerIdRef.current = viewerId;
  }, [viewerId]);
  useEffect(() => {
    threadsRef.current = threads;
  }, [threads]);
  useEffect(() => {
    setBrowserNotifyOn(readBrowserNotifyEnabled());
  }, []);

  const scrollLogToBottom = useCallback((behavior: ScrollBehavior = "auto") => {
    const el = logRef.current;
    if (!el) return;
    // Scroll only the log. scrollIntoView also moves parent panes and makes the
    // compose bar jump (unlike WhatsApp's fixed input chrome).
    const top = Math.max(0, el.scrollHeight - el.clientHeight);
    if (behavior === "smooth" && typeof el.scrollTo === "function") {
      el.scrollTo({ top, behavior: "smooth" });
    } else {
      el.scrollTop = top;
    }
    stickToBottomRef.current = true;
    setShowJumpToLatest(false);
  }, []);

  const resolvePeerE2eKey = useCallback(async (peerUserId: string | undefined) => {
    if (!peerUserId) return null;
    if (peerE2eCacheRef.current.has(peerUserId)) {
      return peerE2eCacheRef.current.get(peerUserId) ?? null;
    }
    const key = await fetchPeerE2ePublicKey(peerUserId);
    peerE2eCacheRef.current.set(peerUserId, key);
    return key;
  }, []);

  const decryptDirectMessages = useCallback(
    async (threadId: string, rows: Message[], peerUserId?: string) => {
      const peerKey = await resolvePeerE2eKey(peerUserId);
      if (!peerKey) {
        return rows.map((m) =>
          isE2eEncryptedBody(m.body) ? { ...m, body: "Line" } : m,
        );
      }
      return Promise.all(
        rows.map(async (m) => {
          if (!isE2eEncryptedBody(m.body)) return m;
          const body = await decryptE2eBody(m.body, peerKey, threadId);
          return { ...m, body };
        }),
      );
    },
    [resolvePeerE2eKey],
  );

  const updateLogScrollState = useCallback(() => {
    const el = logRef.current;
    if (!el) return;
    const needsJump = chainLogNeedsJump({
      scrollTop: el.scrollTop,
      scrollHeight: el.scrollHeight,
      clientHeight: el.clientHeight,
    });
    setShowJumpToLatest(needsJump);
    stickToBottomRef.current = !needsJump;
  }, []);

  useEffect(() => {
    if (!activeId) return;
    stickToBottomRef.current = true;
    setShowJumpToLatest(false);
    setReplyTarget(null);
  }, [activeId]);

  useEffect(() => {
    const el = logRef.current;
    if (!el) return;
    const onScroll = () => updateLogScrollState();
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => el.removeEventListener("scroll", onScroll);
  }, [activeId, updateLogScrollState]);

  useEffect(() => {
    if (!activeId || messages.length === 0) return;
    if (stickToBottomRef.current) {
      scrollLogToBottom("auto");
    } else {
      updateLogScrollState();
    }
  }, [activeId, messages, scrollLogToBottom, updateLogScrollState]);

  const startReplyToMessage = useCallback((target: ChainReplyTarget) => {
    setReplyTarget(target);
    requestAnimationFrame(() => composeInputRef.current?.focus());
  }, []);

  const activeThread = useMemo(
    () => threads.find((t) => t.id === activeId) ?? null,
    [threads, activeId],
  );

  const chainPositions = useMemo(() => {
    const byId = new Map(messages.map((m) => [m.id, m]));
    const depth = new Map<string, number>();
    const children = new Set<string>();
    function depthOf(id: string, seen = new Set<string>()): number {
      if (depth.has(id)) return depth.get(id)!;
      if (seen.has(id)) return 0;
      seen.add(id);
      const m = byId.get(id);
      const parentId = m ? parseChainReply(m.body)?.messageId : null;
      if (parentId && byId.has(parentId)) {
        children.add(id);
        const n = depthOf(parentId, seen) + 1;
        depth.set(id, n);
        return n;
      }
      depth.set(id, 0);
      return 0;
    }
    for (const m of messages) depthOf(m.id);
    const hasChild = new Set<string>();
    for (const m of messages) {
      const parentId = parseChainReply(m.body)?.messageId;
      if (parentId) hasChild.add(parentId);
    }
    const out = new Map<string, "root" | "mid" | "tip" | "solo">();
    for (const m of messages) {
      const d = depth.get(m.id) ?? 0;
      const linked = d > 0 || hasChild.has(m.id);
      if (!linked) {
        out.set(m.id, "solo");
        continue;
      }
      if (d === 0) out.set(m.id, "root");
      else if (hasChild.has(m.id)) out.set(m.id, "mid");
      else out.set(m.id, "tip");
    }
    return out;
  }, [messages]);

  const jumpToChainMessage = useCallback((messageId: string) => {
    const el = document.getElementById(`ii1-chain-msg-${messageId}`);
    el?.scrollIntoView({ behavior: "smooth", block: "center" });
    el?.classList.add("is-chain-flash");
    window.setTimeout(() => el?.classList.remove("is-chain-flash"), 900);
  }, []);

  const filteredThreads = useMemo(() => {
    const q = threadQuery.trim().toLowerCase();
    return threads.filter((t) => {
      // Server already filters by folder when requested; keep client filter as defense in depth.
      if (threadFolder(t) !== inboxFolder) return false;
      if (!q) return true;
      const hay = `${t.peerHandle} ${t.peerDisplayName} ${t.lastBody ?? ""}`.toLowerCase();
      return hay.includes(q);
    });
  }, [threads, threadQuery, inboxFolder]);

  const markThreadRead = useCallback((threadId: string, at?: string) => {
    const stamp = at ?? new Date().toISOString();
    const prev = readAtRef.current.get(threadId);
    if (prev && new Date(prev).getTime() >= new Date(stamp).getTime()) {
      return;
    }
    readAtRef.current.set(threadId, stamp);
    writeMapToStorage(readAtRef.current);
    bumpRead((n) => n + 1);
    void fetch(`/api/messages/${encodeURIComponent(threadId)}`, {
      method: "PATCH",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "mark_read", readAt: stamp }),
    }).catch(() => {
      /* offline / missing table: local stamp still wins */
    });
  }, []);

  const isThreadUnread = useCallback(
    (thread: Thread) => {
      if (!thread.lastAt) return false;
      if (activeIdRef.current === thread.id) return false;
      // Your own tip does not reopen unread after you Drop.
      if (viewerIdRef.current && thread.lastSenderId === viewerIdRef.current) return false;
      const readAt = readAtRef.current.get(thread.id);
      if (!readAt) return true;
      return new Date(thread.lastAt).getTime() > new Date(readAt).getTime();
    },
    [],
  );

  const loadThreads = useCallback(async () => {
    if (!viewerSignedIn) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const folderQ = `folder=${encodeURIComponent(inboxFolder)}`;
      const inboxUrl =
        isOwner && profileHandle
          ? `/api/social/${encodeURIComponent(profileHandle)}/messages?${folderQ}`
          : `/api/messages?${folderQ}`;
      const res = await fetch(inboxUrl, { credentials: "include", cache: "no-store" });
      if (res.status === 401) {
        setStatus("Sign in to use Line");
        setLoading(false);
        return;
      }
      if (res.status === 403) {
        setStatus("Line is private to the profile owner");
        setLoading(false);
        return;
      }
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(apiErrorMessage(data, "Could not load chains"));
      const nextLounge = Boolean((data as { loungeAccess?: boolean }).loungeAccess);
      const nextDouds = Boolean((data as { doudsAccess?: boolean }).doudsAccess);
      const nextTeam = Boolean((data as { teamAccess?: boolean }).teamAccess);
      setLoungeAccess(nextLounge);
      setDoudsAccess(nextDouds);
      setTeamAccess(nextTeam);
      if (!pinnedFolder && !nextLounge && inboxFolder === "lounge") {
        applyInboxFolder("primary");
      } else if (!pinnedFolder && !nextDouds && inboxFolder === "douds") {
        applyInboxFolder("primary");
      } else if (!pinnedFolder && !nextTeam && inboxFolder === "team") {
        applyInboxFolder("primary");
      }
      const cursors = (data as { readCursors?: Record<string, string> }).readCursors;
      if (mergeReadCursors(readAtRef.current, cursors)) {
        writeMapToStorage(readAtRef.current);
        bumpRead((n) => n + 1);
      }
      setThreads((data.threads as Thread[]) ?? []);
    } catch (e) {
      setStatus(e instanceof Error ? e.message : "Could not load chains");
    } finally {
      setLoading(false);
    }
  }, [viewerSignedIn, isOwner, profileHandle, inboxFolder, applyInboxFolder, pinnedFolder]);

  const reactToMessage = useCallback(
    async (messageId: string, emoji: string, on: boolean) => {
      const threadId = activeIdRef.current;
      if (!threadId || parseVaultChainThreadId(threadId)) return;
      setMessages((prev) =>
        prev.map((m) => {
          if (m.id !== messageId) return m;
          const reactions = [...(m.reactions ?? [])];
          const idx = reactions.findIndex((r) => r.emoji === emoji);
          if (on) {
            if (idx >= 0) {
              const cur = reactions[idx]!;
              reactions[idx] = {
                ...cur,
                count: cur.reactedByMe ? cur.count : cur.count + 1,
                reactedByMe: true,
              };
            } else {
              reactions.push({ emoji, count: 1, reactedByMe: true });
            }
          } else if (idx >= 0) {
            const cur = reactions[idx]!;
            if (cur.count <= 1) reactions.splice(idx, 1);
            else reactions[idx] = { ...cur, count: cur.count - 1, reactedByMe: false };
          }
          return { ...m, reactions };
        }),
      );
      try {
        const res = await fetch(`/api/messages/${encodeURIComponent(threadId)}/reactions`, {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ messageId, emoji, on }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          reactions?: Reaction[];
          message?: string;
        };
        if (!res.ok) throw new Error(apiErrorMessage(data, "Could not react"));
        if (data.reactions) {
          setMessages((prev) =>
            prev.map((m) => (m.id === messageId ? { ...m, reactions: data.reactions } : m)),
          );
        }
      } catch (e) {
        setStatus(e instanceof Error ? e.message : "Could not react");
      }
    },
    [],
  );

  const openThread = useCallback(
    async (threadId: string, opts?: { silent?: boolean }) => {
      if (!opts?.silent) {
        setActiveId(threadId);
        setStatus(null);
      }
      try {
        const vaultId = vaultProjectIdFromThread(threadId, threadsRef.current);
      if (vaultId) {
        const res = await fetch(`/api/projects/${encodeURIComponent(vaultId)}/chat`, {
          credentials: "include",
          cache: "no-store",
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(apiErrorMessage(data, "Could not open vault chain"));
        const nextMessages = mapVaultChatToMessages(
          Array.isArray(data.messages) ? data.messages : [],
        );
        const nextViewer = typeof data.viewer_id === "string" ? data.viewer_id : null;
        const vaultThreadId = vaultChainThreadId(vaultId);
        if (!opts?.silent) {
          setActiveId(vaultThreadId);
          setMessages(nextMessages);
          setViewerId(nextViewer);
          for (const m of nextMessages) seenMessageIds.current.add(m.id);
          const last = nextMessages[nextMessages.length - 1];
          markThreadRead(vaultThreadId, last?.createdAt ?? new Date().toISOString());
          return;
        }
        const me = nextViewer ?? viewerIdRef.current;
        const vaultName =
          threadsRef.current.find((t) => parseVaultChainThreadId(t.id) === vaultId)?.peerDisplayName ||
          "Vault chain";
        for (const m of nextMessages) {
          if (seenMessageIds.current.has(m.id)) continue;
          seenMessageIds.current.add(m.id);
          if (me && m.senderId !== me) {
            showBrowserChatNotification({
              title: vaultName,
              body: "Open Chains to read it.",
              tag: `esi-vault-${m.id}`,
              href: `/explore/line?surface=inbox&vault=${encodeURIComponent(vaultId)}`,
            });
            if (typeof document !== "undefined" && !document.hidden) {
              setStatus(`${vaultName}: new message`);
            }
          }
        }
        if (activeIdRef.current === vaultThreadId || activeIdRef.current === threadId) {
          setMessages(nextMessages);
          if (nextViewer) setViewerId(nextViewer);
          const last = nextMessages[nextMessages.length - 1];
          markThreadRead(vaultThreadId, last?.createdAt ?? new Date().toISOString());
        }
        return;
      }

      const res = await fetch(`/api/messages/${threadId}`, {
          credentials: "include",
          cache: "no-store",
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(apiErrorMessage(data, "Could not open thread"));
        const rawMessages = (data.messages as Message[]) ?? [];
        const peerUserId = threadsRef.current.find((t) => t.id === threadId)?.peerUserId;
        const nextMessages =
          threadKind(
            threadsRef.current.find((t) => t.id === threadId),
            threadId,
          ) === "direct"
            ? await decryptDirectMessages(threadId, rawMessages, peerUserId)
            : rawMessages;
        const nextViewer = typeof data.viewerId === "string" ? data.viewerId : null;
        const nextPeerRead =
          typeof (data as { peerReadAt?: unknown }).peerReadAt === "string"
            ? (data as { peerReadAt: string }).peerReadAt
            : null;
        if (!opts?.silent) {
          setMessages(nextMessages);
          setViewerId(nextViewer);
          setPeerReadAt(nextPeerRead);
          for (const m of nextMessages) seenMessageIds.current.add(m.id);
          const last = nextMessages[nextMessages.length - 1];
          markThreadRead(threadId, last?.createdAt ?? new Date().toISOString());
          return;
        }
        const me = nextViewer ?? viewerIdRef.current;
        for (const m of nextMessages) {
          if (seenMessageIds.current.has(m.id)) continue;
          seenMessageIds.current.add(m.id);
          if (me && m.senderId !== me) {
            const peer =
              threadsRef.current.find((t) => t.id === threadId)?.peerHandle ||
              peerHandle ||
              "someone";
            showBrowserChatNotification({
              title: `New Line from @${peer}`,
              body: "Open Line to read it.",
              tag: `esi-dm-${m.id}`,
              href: "/explore/line?surface=inbox",
            });
            if (typeof document !== "undefined" && !document.hidden) {
              setStatus(`New Line from @${peer}`);
            }
          }
        }
        if (activeIdRef.current === threadId) {
          setMessages(nextMessages);
          if (nextViewer) setViewerId(nextViewer);
          setPeerReadAt(nextPeerRead);
          const last = nextMessages[nextMessages.length - 1];
          markThreadRead(threadId, last?.createdAt ?? new Date().toISOString());
        }
      } catch (e) {
        if (!opts?.silent) {
          setStatus(e instanceof Error ? e.message : "Could not open thread");
        }
      }
    },
    [peerHandle, markThreadRead, decryptDirectMessages],
  );

  const startWithPeer = useCallback(async () => {
    if (!peerHandle || !viewerSignedIn) return;
    setStatus(null);
    try {
      const res = await fetch("/api/messages", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ handle: peerHandle }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) {
        window.location.href = ii1WelcomeHref({
          tab: "signin",
          next: lineProfileHref(peerHandle),
        });
        return;
      }
      if (!res.ok) throw new Error(apiErrorMessage(data, "Could not start chat"));
      await loadThreads();
      if (typeof data.threadId === "string") await openThread(data.threadId);
    } catch (e) {
      setStatus(e instanceof Error ? e.message : "Could not start chat");
    }
  }, [peerHandle, viewerSignedIn, loadThreads, openThread]);

  const startComposeWith = useCallback(
    async (handle: string) => {
      if (!viewerSignedIn || composeBusy) return;
      setComposeBusy(handle);
      setStatus(null);
      try {
        const res = await fetch("/api/messages", {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ handle }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(apiErrorMessage(data, "Could not start chat"));
        setComposeOpen(false);
        setComposeQuery("");
        await loadThreads();
        if (typeof data.threadId === "string") await openThread(data.threadId);
      } catch (e) {
        setStatus(e instanceof Error ? e.message : "Could not start chat");
      } finally {
        setComposeBusy(null);
      }
    },
    [viewerSignedIn, composeBusy, loadThreads, openThread],
  );

  const createGroupChain = useCallback(async () => {
    if (!viewerSignedIn || groupBusy) return;
    const name = groupName.trim();
    const handles = groupMembers.map((m) => m.handle).filter(Boolean);
    if (!name || handles.length === 0) {
      setStatus("Add a group name and at least one member");
      return;
    }
    setGroupBusy(true);
    setStatus(null);
    try {
      const res = await fetch("/api/messages", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "group", name, handles }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(apiErrorMessage(data, "Could not create group"));
      setComposeOpen(false);
      setComposeQuery("");
      setGroupName("");
      setGroupMembers([]);
      setComposeMode("direct");
      if (inboxFolder === "general") setInboxFolder("primary");
      await loadThreads();
      if (typeof data.threadId === "string") await openThread(data.threadId);
    } catch (e) {
      setStatus(e instanceof Error ? e.message : "Could not create group");
    } finally {
      setGroupBusy(false);
    }
  }, [viewerSignedIn, groupBusy, groupName, groupMembers, loadThreads, openThread, inboxFolder]);

  const respondToRequest = useCallback(
    async (action: "accept" | "hide") => {
      const threadId = activeIdRef.current;
      if (!threadId) return;
      setStatus(null);
      try {
        const res = await fetch(`/api/messages/${encodeURIComponent(threadId)}`, {
          method: "PATCH",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(apiErrorMessage(data, "Could not update request"));
        await loadThreads();
        if (action === "hide") setActiveId(null);
      } catch (e) {
        setStatus(e instanceof Error ? e.message : "Could not update request");
      }
    },
    [loadThreads],
  );

  useEffect(() => {
    void loadThreads();
  }, [loadThreads]);

  useEffect(() => {
    if (!vaultProjectId || !viewerSignedIn) return;
    void openThread(vaultChainThreadId(vaultProjectId));
  }, [vaultProjectId, viewerSignedIn, openThread]);

  useEffect(() => {
    if (!focusChainId || !viewerSignedIn || loading) return;
    if (focusOpenedRef.current === focusChainId) return;
    const nextFolder = folderForChainThreadId(focusChainId);
    if (nextFolder && nextFolder !== inboxFolder) {
      applyInboxFolder(nextFolder);
      return;
    }
    focusOpenedRef.current = focusChainId;
    void openThread(focusChainId);
  }, [focusChainId, viewerSignedIn, loading, inboxFolder, applyInboxFolder, openThread]);

  useEffect(() => {
    if (!peerHandle || !viewerSignedIn) return;
    if (peerBootstrappedRef.current === peerHandle) return;
    peerBootstrappedRef.current = peerHandle;
    void startWithPeer();
  }, [peerHandle, viewerSignedIn, startWithPeer]);

  useEffect(() => {
    if (!viewerSignedIn || !activeId) return;
    const id = window.setInterval(() => {
      void openThread(activeId, { silent: true });
    }, 20000);
    return () => window.clearInterval(id);
  }, [viewerSignedIn, activeId, openThread]);

  useEffect(() => {
    if (!composeOpen || !viewerSignedIn) return;
    const q = composeQuery.trim();
    if (q.length < 1) {
      setComposePeers(
        threads.map((t) => ({
          handle: t.peerHandle,
          displayName: t.peerDisplayName || t.peerHandle,
          avatarUrl: t.peerAvatarUrl,
        })),
      );
      return;
    }
    let cancelled = false;
    const t = window.setTimeout(() => {
      void (async () => {
        try {
          const res = await fetch(
            `/api/explore/users/search?q=${encodeURIComponent(q)}`,
            { credentials: "include" },
          );
          const data = (await res.json().catch(() => ({}))) as {
            users?: Array<{
              handle: string;
              displayName?: string;
              avatarUrl?: string | null;
            }>;
          };
          if (cancelled) return;
          setComposePeers(
            (data.users ?? []).map((u) => ({
              handle: u.handle,
              displayName: u.displayName || u.handle,
              avatarUrl: u.avatarUrl,
            })),
          );
        } catch {
          if (!cancelled) setComposePeers([]);
        }
      })();
    }, 220);
    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
  }, [composeOpen, composeQuery, viewerSignedIn, threads]);

  useEffect(() => {
    if (!status) return;
    const t = window.setTimeout(() => setStatus(null), 4200);
    return () => window.clearTimeout(t);
  }, [status]);

  async function toggleBrowserNotify() {
    if (!isBrowserNotificationSupported()) {
      setStatus("Browser notifications are not supported here");
      return;
    }
    if (!browserNotifyOn) {
      const perm = await requestBrowserNotificationPermission();
      if (perm !== "granted") {
        setStatus("Notification permission denied");
        return;
      }
      writeBrowserNotifyEnabled(true);
      setBrowserNotifyOn(true);
      setStatus("Browser alerts on for new messages while this tab is open");
      return;
    }
    writeBrowserNotifyEnabled(false);
    setBrowserNotifyOn(false);
    setStatus("Browser alerts off");
  }

  async function send(overrideBody?: string) {
    const text = (overrideBody ?? draft).trim();
    const mediaForShip = overrideBody ? [] : draftMedia;
    const shipBody = overrideBody
      ? text
      : joinLineBodyMedia(text, mediaForShip);
    if (!activeId || !shipBody.trim() || sending) return;
    const outboundPlain = replyTarget
      ? encodeChainReply({
          messageId: replyTarget.messageId,
          authorLabel: replyTarget.authorLabel,
          snippet: replyTarget.snippet,
          body: shipBody,
        })
      : shipBody;
    setSending(true);
    setStatus(null);
    try {
      const vaultId = vaultProjectIdFromThread(activeId, threads);
      const kind = threadKind(
        threads.find((t) => t.id === activeId),
        activeId,
      );
      let outbound = outboundPlain;
      if (!vaultId && kind === "direct") {
        const peerUserId = threads.find((t) => t.id === activeId)?.peerUserId;
        const peerKey = await resolvePeerE2eKey(peerUserId);
        if (peerKey) {
          await bootstrapE2eKeys();
          outbound = await encryptE2eForPeer(outboundPlain, peerKey, activeId);
        }
      }
      const res = vaultId
        ? await fetch(`/api/projects/${encodeURIComponent(vaultId)}/chat`, {
            method: "POST",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ body: outbound }),
          })
        : await fetch(`/api/messages/${activeId}`, {
            method: "POST",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ body: outbound }),
          });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(apiErrorMessage(data, "Could not send"));
      if (!overrideBody) {
        setDraft("");
        setDraftMedia((prev) => {
          for (const m of prev) {
            if (m.previewUrl?.startsWith("blob:")) URL.revokeObjectURL(m.previewUrl);
          }
          return [];
        });
      }
      setReplyTarget(null);
      setWaterDropFlight(true);
      window.setTimeout(() => setWaterDropFlight(false), 420);
      if (data.message) {
        const raw = data.message as Record<string, unknown>;
        const msg: Message = vaultId
          ? {
              id: String(raw.id || ""),
              senderId: String(raw.author_id || raw.senderId || ""),
              senderDisplayName:
                String(raw.author_display_name || raw.senderDisplayName || "").trim() || undefined,
              senderHandle:
                typeof raw.author_handle === "string"
                  ? raw.author_handle
                  : typeof raw.senderHandle === "string"
                    ? raw.senderHandle
                    : undefined,
              senderAvatarUrl:
                sanitizeAvatarUrl(
                  typeof raw.author_avatar_url === "string"
                    ? raw.author_avatar_url
                    : typeof raw.senderAvatarUrl === "string"
                      ? raw.senderAvatarUrl
                      : null,
                ) ?? undefined,
              body: String(raw.body || outboundPlain),
              createdAt: String(raw.created_at || raw.createdAt || new Date().toISOString()),
            }
          : {
              id: String(raw.id || ""),
              senderId: String(raw.senderId || viewerId || ""),
              body: outboundPlain,
              createdAt: String(raw.createdAt || new Date().toISOString()),
            };
        seenMessageIds.current.add(msg.id);
        stickToBottomRef.current = true;
        setMessages((prev) => [...prev, msg]);
        if (msg.id) {
          setWaterDropMessageId(msg.id);
          window.setTimeout(() => {
            setWaterDropMessageId((cur) => (cur === msg.id ? null : cur));
          }, 640);
        }
        markThreadRead(activeId, msg.createdAt);
        // Instant log pin after layout; avoid smooth scroll fighting the fixed bar.
        requestAnimationFrame(() => {
          scrollLogToBottom("auto");
          requestAnimationFrame(() => scrollLogToBottom("auto"));
        });
      } else {
        await openThread(activeId);
      }
      await loadThreads();
      // Keep focus in the input so the keyboard / chrome do not collapse then expand.
      requestAnimationFrame(() => composeInputRef.current?.focus());
    } catch (e) {
      setStatus(e instanceof Error ? e.message : "Could not send");
    } finally {
      setSending(false);
    }
  }

  if (!viewerSignedIn) {
    const next = peerHandle ? lineProfileHref(peerHandle) : "/explore/line?surface=inbox";
    return (
      <div className="ii1-msgs ii1-msgs--guest">
        <p className="ii1-profile__empty">
          Talk is for accounts. Sign up or Sign in to message, then come back here.
        </p>
        <div className="ii1-profile__setup-actions">
          <a
            href={ii1WelcomeHref({ tab: "signup", next })}
            className="ii1-profile__btn ii1-profile__btn--primary"
          >
            Sign up
          </a>
          <a href={ii1WelcomeHref({ tab: "signin", next })} className="ii1-profile__btn">
            Sign in
          </a>
        </div>
      </div>
    );
  }

  const chatOpen = Boolean(activeId);
  const layoutClass = sheet ? " ii1-msgs--sheet" : "";
  const embeddedClass = embedded ? " ii1-msgs--embedded" : "";
  const chatClass = [
    chatOpen ? "is-chat-open" : "",
    attachOpen ? "is-attach-open" : "",
  ]
    .filter(Boolean)
    .map((c) => ` ${c}`)
    .join("");
  const canCreateGroup = inboxFolder === "primary" || inboxFolder === "general";
  const canComposeHere = canComposeInChainFolder(inboxFolder);
  const canDrop = Boolean(draft.trim() || draftMedia.length > 0);

  const openCompose = useCallback(
    (mode: "direct" | "group" = "direct") => {
      const nextMode = canCreateGroup ? mode : "direct";
      setComposeMode(nextMode);
      setComposeOpen(true);
    },
    [canCreateGroup],
  );

  const showSheetChrome = sheet && !embedded;

  const inboxHead = showSheetChrome ? (
    <header className="ii1-msgs__topbar">
      <div className="ii1-msgs__topbar-main">
        <h1 className="ii1-msgs__topbar-title">{II1_LINE_CHAINS_LABEL}</h1>
        {profileHandle ? (
          <p className="ii1-msgs__topbar-sub">@{profileHandle}</p>
        ) : null}
      </div>
      <div className="ii1-msgs__topbar-actions">
        {isBrowserNotificationSupported() ? (
          <button
            type="button"
            className={`ii1-msgs__icon-btn${browserNotifyOn ? " is-on" : ""}`}
            aria-label={browserNotifyOn ? "Browser alerts on" : "Enable browser alerts"}
            title={browserNotifyOn ? "Browser alerts on" : "Enable browser alerts"}
            onClick={() => void toggleBrowserNotify()}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
              <path
                d="M12 4.5a4.5 4.5 0 0 0-4.5 4.5v3.2l-1.4 2.3h11.8l-1.4-2.3V9A4.5 4.5 0 0 0 12 4.5Z"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinejoin="round"
              />
              <path d="M10 18.5a2 2 0 0 0 4 0" stroke="currentColor" strokeWidth="1.5" />
            </svg>
          </button>
        ) : null}
        {isOwner && canComposeHere ? (
          <button
            type="button"
            className="ii1-msgs__icon-btn"
            aria-label={II1_LINE_CHAINS_NEW_LABEL}
            title={II1_LINE_CHAINS_NEW_LABEL}
            onClick={() => openCompose(canCreateGroup && inboxFolder === "general" ? "group" : "direct")}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
              <path
                d="M4.5 6.5h15v9.5H9.2L4.5 20v-13.5Z"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinejoin="round"
              />
              <path d="M12 8.5v7M8.5 12h7" stroke="currentColor" strokeWidth="1.5" />
            </svg>
          </button>
        ) : null}
      </div>
    </header>
  ) : embedded ? (
    <header className="ii1-msgs__chains-toolbar">
      <div className="ii1-msgs__chains-toolbar-brand">
        <span className="ii1-msgs__chains-mark" aria-hidden>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
            <path
              d="M9.5 14.5l5-5M8 17a3.5 3.5 0 1 1 0-7h2.2M16 7a3.5 3.5 0 1 1 0 7h-2.2"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
          </svg>
        </span>
        <h2 className="ii1-msgs__chains-toolbar-title">{II1_LINE_CHAINS_LABEL}</h2>
      </div>
      <div className="ii1-msgs__chains-toolbar-actions">
        {isBrowserNotificationSupported() ? (
          <button
            type="button"
            className={`ii1-msgs__icon-btn${browserNotifyOn ? " is-on" : ""}`}
            aria-label={browserNotifyOn ? "Browser alerts on" : "Enable browser alerts"}
            title={browserNotifyOn ? "Browser alerts on" : "Enable browser alerts"}
            onClick={() => void toggleBrowserNotify()}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
              <path
                d="M12 4.5a4.5 4.5 0 0 0-4.5 4.5v3.2l-1.4 2.3h11.8l-1.4-2.3V9A4.5 4.5 0 0 0 12 4.5Z"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinejoin="round"
              />
              <path d="M10 18.5a2 2 0 0 0 4 0" stroke="currentColor" strokeWidth="1.5" />
            </svg>
          </button>
        ) : null}
        {isOwner && canComposeHere ? (
          <button
            type="button"
            className="ii1-msgs__refresh ii1-msgs__refresh--primary"
            onClick={() => openCompose(inboxFolder === "general" ? "group" : "direct")}
          >
            {II1_LINE_CHAINS_NEW_LABEL}
          </button>
        ) : null}
      </div>
    </header>
  ) : (
    <header className="ii1-msgs__inbox-head">
      <h3>{isOwner ? II1_LINE_CHAINS_LABEL : "Conversation"}</h3>
      <div className="ii1-msgs__inbox-head-actions">
        {isBrowserNotificationSupported() ? (
          <button type="button" className="ii1-msgs__refresh" onClick={() => void toggleBrowserNotify()}>
            {browserNotifyOn ? "Alerts on" : "Enable alerts"}
          </button>
        ) : null}
        {isOwner && canComposeHere ? (
          <button
            type="button"
            className="ii1-msgs__refresh"
            onClick={() => openCompose(inboxFolder === "general" ? "group" : "direct")}
          >
            {II1_LINE_CHAINS_NEW_LABEL}
          </button>
        ) : null}
        {!isOwner && peerHandle ? (
          <button type="button" className="ii1-msgs__refresh" onClick={() => void startWithPeer()}>
            Refresh
          </button>
        ) : (
          <button type="button" className="ii1-msgs__refresh" onClick={() => void loadThreads()}>
            Refresh
          </button>
        )}
      </div>
    </header>
  );

  return (
    <section className={`ii1-msgs${layoutClass}${embeddedClass}`} aria-label={II1_LINE_CHAINS_LABEL}>
      {showSheetChrome ? inboxHead : null}
      <div className={`ii1-msgs__layout${chatClass}`}>
        <aside className="ii1-msgs__inbox" aria-label={II1_LINE_CHAINS_LABEL}>
          {!showSheetChrome ? inboxHead : null}
          {isOwner ? (
            <label className="ii1-msgs__search">
              <span className="sr-only">{II1_LINE_CHAINS_SEARCH_PLACEHOLDER}</span>
              <span className="ii1-msgs__search-icon" aria-hidden>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                  <circle cx="11" cy="11" r="6.5" stroke="currentColor" strokeWidth="1.5" />
                  <path d="M16 16l4.5 4.5" stroke="currentColor" strokeWidth="1.5" />
                </svg>
              </span>
              <input
                type="search"
                className="ii1-msgs__search-input"
                placeholder={II1_LINE_CHAINS_SEARCH_PLACEHOLDER}
                value={threadQuery}
                onChange={(e) => setThreadQuery(e.target.value)}
                aria-label={II1_LINE_CHAINS_SEARCH_PLACEHOLDER}
              />
            </label>
          ) : null}
          {isOwner && !pinnedFolder ? (
            <div className="ii1-msgs__folders" role="tablist" aria-label="Chain folders">
              {(
                [
                  { folder: "primary" as const, label: II1_LINE_CHAINS_FOLDER_PRIMARY },
                  { folder: "general" as const, label: II1_LINE_CHAINS_FOLDER_GENERAL },
                  { folder: "vault" as const, label: II1_LINE_CHAINS_FOLDER_VAULT },
                  { folder: "lounge" as const, label: II1_LINE_CHAINS_FOLDER_LOUNGE },
                  { folder: "douds" as const, label: II1_LINE_CHAINS_FOLDER_DOUDS },
                  { folder: "requests" as const, label: II1_LINE_CHAINS_FOLDER_REQUESTS },
                  { folder: "team" as const, label: II1_LINE_CHAINS_FOLDER_TEAM },
                ] as const
              )
                .filter((tab) => {
                  if (tab.folder === "lounge") return loungeAccess;
                  if (tab.folder === "douds") return doudsAccess;
                  if (tab.folder === "team") return teamAccess;
                  return true;
                })
                .map(({ folder, label }) => (
                  <button
                    key={folder}
                    type="button"
                    role="tab"
                    aria-selected={inboxFolder === folder}
                    className={`ii1-msgs__folder${inboxFolder === folder ? " is-active" : ""}`}
                    onClick={() => applyInboxFolder(folder)}
                  >
                    {label}
                  </button>
                ))}
            </div>
          ) : null}
          {isOwner ? (
            <div className="ii1-msgs__world">
              <p className="ii1-msgs__world-hint">{chainFolderHint(inboxFolder)}</p>
              {inboxFolder === "lounge" ? (
                <div className="ii1-msgs__world-utils">
                  <a href="/beta-lounge?view=book">{II1_LINE_CHAINS_LOUNGE_BOOK}</a>
                  <a href="/beta-lounge?view=kit">{II1_LINE_CHAINS_LOUNGE_KIT}</a>
                </div>
              ) : null}
            </div>
          ) : null}
          {!loading && threads.length === 0 ? (
            <div className="ii1-msgs__empty">
              <p className="ii1-msgs__hint">
                {isOwner
                  ? chainFolderEmptyCopy(inboxFolder)
                  : "Starting conversation…"}
              </p>
              {isOwner && canComposeHere ? (
                <button
                  type="button"
                  className="ii1-profile__btn ii1-profile__btn--primary"
                  onClick={() => openCompose(inboxFolder === "general" ? "group" : "direct")}
                >
                  {II1_LINE_CHAINS_NEW_LABEL}
                </button>
              ) : null}
            </div>
          ) : null}
          {!loading && threads.length > 0 && filteredThreads.length === 0 ? (
            <p className="ii1-msgs__hint">No matches.</p>
          ) : null}
          {loading && threads.length === 0 ? <p className="ii1-msgs__hint">Loading…</p> : null}
          <ul className="ii1-msgs__thread-list ii1-msgs__thread-list--chain">
            {filteredThreads.map((t) => {
              const unread = isThreadUnread(t);
              const timeLabel = formatThreadListTime(t.lastAt ?? t.updatedAt);
              const vault = t.kind === "vault" || Boolean(parseVaultChainThreadId(t.id));
              const kind = threadKind(t, t.id);
              const isChannel = kind === "lounge" || kind === "beta" || kind === "douds" || kind === "team";
              const badge = isChannel ? null : chainKindBadge(kind);
              const displayName = cleanChainDisplayName(
                t.peerDisplayName || t.peerHandle,
                isChannel ? t.peerHandle : "Chain",
              );
              return (
                <li key={t.id} className="ii1-msgs__thread-item">
                  <button
                    type="button"
                    className={`ii1-msgs__thread${activeId === t.id ? " is-active" : ""}${unread ? " is-unread" : ""}${isChannel ? " is-channel" : ""}`}
                    onClick={() => void openThread(t.id)}
                  >
                    <span className="ii1-msgs__thread-rail" aria-hidden>
                      <span className="ii1-msgs__thread-rail-line" />
                      <span className="ii1-msgs__thread-rail-node" />
                    </span>
                    <ThreadAvatar thread={t} />
                    <span className="ii1-msgs__thread-body">
                      <span className="ii1-msgs__thread-top">
                        <span className="ii1-msgs__thread-name">
                          {isChannel ? displayName : displayName}
                          {vault ? <span className="ii1-msgs__kind">Vault</span> : null}
                          {badge && !vault ? <span className="ii1-msgs__kind">{badge}</span> : null}
                        </span>
                        {timeLabel ? (
                          <time className="ii1-msgs__thread-time" dateTime={t.lastAt ?? t.updatedAt}>
                            {timeLabel}
                          </time>
                        ) : null}
                      </span>
                      <span className="ii1-msgs__thread-bottom">
                        <span className="ii1-msgs__preview">
                          {vault && !t.lastBody
                            ? "Vault chain"
                            : linePreviewBody(t.lastBody)}
                        </span>
                        {unread ? <span className="ii1-msgs__unread" aria-label="Unread" /> : null}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </aside>

        <section className="ii1-msgs__pane" aria-label="Chain thread">
          {sheet && chatOpen ? (
            <header className="ii1-msgs__chat-head">
              <button
                type="button"
                className="ii1-msgs__back"
                aria-label={`Back to ${II1_LINE_CHAINS_LABEL}`}
                onClick={() => setActiveId(null)}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
                  <path
                    d="M14.5 6.5 9 12l5.5 5.5"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>
              {activeThread ? (
                (() => {
                  const kind = threadKind(activeThread, activeThread.id);
                  const isVault =
                    kind === "vault" || Boolean(parseVaultChainThreadId(activeThread.id));
                  const canOpenProfile = kind === "direct" && Boolean(activeThread.peerHandle);
                  const displayName = cleanChainDisplayName(
                    activeThread.peerDisplayName || activeThread.peerHandle,
                  );
                  const peerSub = isVault
                    ? "Project chain"
                    : kind === "group"
                      ? `${activeThread.memberCount ?? ""} members`.trim() || "Group chain"
                      : kind === "lounge" || kind === "beta"
                        ? II1_LINE_CHAINS_ROOM_LOUNGE
                        : kind === "douds"
                          ? II1_LINE_CHAINS_ROOM_DOUDS
                          : kind === "team"
                            ? II1_LINE_CHAINS_ROOM_TEAM
                            : `@${activeThread.peerHandle}`;
                  return (
                    <button
                      type="button"
                      className="ii1-msgs__chat-peer-btn"
                      onClick={() => {
                        if (canOpenProfile) {
                          openLineProfile(activeThread.peerHandle);
                          return;
                        }
                        setActiveId(null);
                      }}
                      aria-label={
                        canOpenProfile
                          ? `Open @${activeThread.peerHandle} on Line`
                          : `Back to ${II1_LINE_CHAINS_LABEL}`
                      }
                    >
                      <ThreadAvatar thread={activeThread} />
                      <div className="ii1-msgs__chat-peer">
                        <strong>{displayName}</strong>
                        <span>{peerSub}</span>
                      </div>
                    </button>
                  );
                })()
              ) : null}
              <button
                type="button"
                className="ii1-msgs__chat-close"
                aria-label="Close chain"
                onClick={() => setActiveId(null)}
              >
                ×
              </button>
            </header>
          ) : null}
          {!activeId ? (
            <div className="ii1-msgs__pane-empty" role="status">
              <span className="ii1-msgs__pane-empty-mark" aria-hidden>
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none">
                  <path
                    d="M9.5 14.5l5-5M8 17a3.5 3.5 0 1 1 0-7h2.2M16 7a3.5 3.5 0 1 1 0 7h-2.2"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                  />
                </svg>
              </span>
              <p className="ii1-msgs__hint ii1-msgs__hint--pane">{II1_LINE_CHAINS_EMPTY_PANE}</p>
            </div>
          ) : (
            <>
              {activeThread?.memberStatus === "pending" ? (
                <div className="ii1-msgs__request-bar">
                  <p>Accept this chain request to move it into your inbox.</p>
                  <button type="button" className="is-primary" onClick={() => void respondToRequest("accept")}>
                    Accept
                  </button>
                  <button type="button" onClick={() => void respondToRequest("hide")}>
                    Hide
                  </button>
                </div>
              ) : null}
              <div className="ii1-msgs__log-wrap">
                <div className="ii1-msgs__log" role="log" ref={logRef}>
                  {messages.map((m) => (
                    <MessageBubble
                      key={m.id}
                      message={m}
                      viewerId={viewerId}
                      threadId={activeId}
                      thread={activeThread}
                      vaultProjectId={vaultProjectIdFromThread(activeId, threads)}
                      hideReact={hideReactionsForThread(activeThread, activeId)}
                      canReply={activeThread?.memberStatus !== "pending"}
                      chainPos={chainPositions.get(m.id) ?? "solo"}
                      waterDrop={waterDropMessageId === m.id}
                      onReply={startReplyToMessage}
                      onJumpToReply={jumpToChainMessage}
                      onReact={(messageId, emoji, on) => void reactToMessage(messageId, emoji, on)}
                      receipt={lineReceiptForOwnMessage({
                        kind: threadKind(activeThread, activeId),
                        createdAt: m.createdAt,
                        peerReadAt,
                      })}
                    />
                  ))}
                  <div ref={logEndRef} className="ii1-msgs__log-anchor" aria-hidden />
                </div>
                {showJumpToLatest ? (
                  <button
                    type="button"
                    className="ii1-msgs__jump-latest"
                    onClick={() => scrollLogToBottom("smooth")}
                  >
                    Jump to latest
                  </button>
                ) : null}
              </div>
              <form
                className={`ii1-msgs__compose ii1-msgs__compose--rich ii1-msgs__compose--sheet${waterDropFlight ? " is-dropping" : ""}`}
                onSubmit={(e) => {
                  e.preventDefault();
                  void send();
                }}
              >
                {waterDropFlight ? (
                  <span className="ii1-msgs__drop-flight" aria-hidden>
                    <span className="ii1-msgs__drop-flight__drop">
                      <LineWaterDropIcon />
                    </span>
                    <span className="ii1-msgs__drop-flight__ripple" />
                  </span>
                ) : null}
                <div className="ii1-msgs__compose-surface">
                <div
                  className={`ii1-msgs__reply-slot${replyTarget ? " is-on" : ""}`}
                  aria-hidden={!replyTarget}
                >
                  {replyTarget ? (
                    <div className="ii1-msgs__reply-bar" role="status">
                      <span className="ii1-msgs__reply-bar-rail" aria-hidden />
                      <span className="ii1-msgs__reply-bar-copy">
                        <span className="ii1-msgs__reply-bar-main">
                          Replying to <strong>{replyTarget.authorLabel}</strong>
                        </span>
                        <span className="ii1-msgs__reply-bar-snippet">{replyTarget.snippet}</span>
                      </span>
                      <button
                        type="button"
                        className="ii1-msgs__reply-bar-cancel"
                        aria-label="Cancel reply"
                        onClick={() => setReplyTarget(null)}
                      >
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden>
                          <path
                            d="M7 7l10 10M17 7L7 17"
                            stroke="currentColor"
                            strokeWidth="1.6"
                            strokeLinecap="round"
                          />
                        </svg>
                      </button>
                    </div>
                  ) : null}
                </div>
                {draftMedia.length > 0 ? (
                  <ul className="ii1-msgs__compose-media" aria-label="Attached media">
                    {draftMedia.map((item) => {
                      const src = item.previewUrl || item.url;
                      return (
                        <li key={item.url} className="ii1-msgs__compose-media-item">
                          {item.kind === "video" ? (
                            // eslint-disable-next-line jsx-a11y/media-has-caption
                            <video src={src} muted playsInline />
                          ) : (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={src} alt="" />
                          )}
                          <button
                            type="button"
                            className="ii1-msgs__compose-media-remove"
                            aria-label="Remove attachment"
                            disabled={sending}
                            onClick={() =>
                              setDraftMedia((prev) => {
                                const next = prev.filter((m) => m.url !== item.url);
                                if (item.previewUrl?.startsWith("blob:")) {
                                  URL.revokeObjectURL(item.previewUrl);
                                }
                                return next;
                              })
                            }
                          >
                            ×
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                ) : null}
                <div className="ii1-msgs__compose-tools" aria-label="Attach">
                  <button
                    type="button"
                    className="ii1-msgs__compose-tool"
                    aria-label="Camera or photo"
                    title="Photo"
                    disabled={!activeId || sending}
                    onClick={() => {
                      setAttachTab("photos");
                      setAttachOpen(true);
                    }}
                  >
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden>
                      <circle cx="12" cy="12" r="3.2" stroke="currentColor" strokeWidth="1.6" />
                      <path
                        d="M4.5 8.5h3.2l1.3-2h6l1.3 2H19.5v10H4.5v-10Z"
                        stroke="currentColor"
                        strokeWidth="1.6"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </button>
                  <button
                    type="button"
                    className="ii1-msgs__compose-tool"
                    aria-label="Share photo, post, vault, or person"
                    title="Share"
                    disabled={!activeId || sending}
                    onClick={() => {
                      setAttachTab("posts");
                      setAttachOpen(true);
                    }}
                  >
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden>
                      <rect
                        x="4"
                        y="5"
                        width="16"
                        height="14"
                        rx="2"
                        stroke="currentColor"
                        strokeWidth="1.6"
                      />
                      <path d="M4 15l4.2-3.5 3.2 2.4L17 10l3 3" stroke="currentColor" strokeWidth="1.6" />
                    </svg>
                  </button>
                  <button
                    type="button"
                    className="ii1-msgs__compose-tool"
                    aria-label="Mention someone"
                    title="@ someone"
                    disabled={!activeId || sending}
                    onClick={() => {
                      setAttachTab("people");
                      setAttachOpen(true);
                    }}
                  >
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden>
                      <path
                        d="M12 5.5a6.5 6.5 0 1 0 4.6 11.1"
                        stroke="currentColor"
                        strokeWidth="1.6"
                      />
                      <path
                        d="M16.5 12a4.5 4.5 0 1 1-1.4-3.2"
                        stroke="currentColor"
                        strokeWidth="1.6"
                      />
                      <path d="M16.5 8.5V14a2.5 2.5 0 0 0 4 2" stroke="currentColor" strokeWidth="1.6" />
                    </svg>
                  </button>
                </div>
                <div className="ii1-msgs__compose-row">
                <input
                  ref={composeInputRef}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder={
                    draftMedia.length > 0
                      ? "Add a caption…"
                      : vaultProjectIdFromThread(activeId, threads)
                        ? "Message the project…"
                        : II1_LINE_CHAINS_COMPOSE_PLACEHOLDER
                  }
                  maxLength={4000}
                  aria-label={II1_LINE_CHAINS_COMPOSE_LABEL}
                />
                <button
                  type="submit"
                  className="ii1-msgs__compose-drop"
                  disabled={sending || !canDrop}
                  aria-label={sending ? "Dropping…" : II1_LINE_VERB}
                  title={II1_LINE_VERB}
                >
                  <LineWaterDropIcon />
                  <span className="ii1-msgs__compose-drop-label">
                    {sending ? "…" : II1_LINE_VERB}
                  </span>
                </button>
                </div>
                </div>
              </form>
              <Ii1LineAttachSheet
                open={attachOpen}
                title="Add to chain"
                onClose={() => setAttachOpen(false)}
                viewerHandle={profileHandle}
                initialTab={attachTab}
                remainingSlots={Math.max(0, II1_LINE_ATTACH_MAX_ITEMS - draftMedia.length)}
                currentMedia={draftMedia}
                onPick={({ body, media, autoSend }) => {
                  // WhatsApp / IG: photos stage into compose; caption optional; then Drop.
                  // Posts may auto-send as a share card. Mentions / vaults append to draft.
                  if (media?.length) {
                    setDraftMedia((prev) =>
                      [...prev, ...media].slice(0, II1_LINE_ATTACH_MAX_ITEMS),
                    );
                    setAttachOpen(false);
                    window.setTimeout(() => composeInputRef.current?.focus(), 40);
                    return;
                  }
                  const picked = body?.trim() || "";
                  if (!picked) return;
                  if (autoSend) {
                    setAttachOpen(false);
                    void send(picked);
                    return;
                  }
                  const split = splitLineBodyMedia(picked);
                  if (split.media.length) {
                    setDraftMedia((prev) =>
                      [...prev, ...split.media].slice(0, II1_LINE_ATTACH_MAX_ITEMS),
                    );
                    if (split.text.trim()) {
                      setDraft((prev) => {
                        const add = split.text.trim();
                        const merged = prev.trim() ? `${prev.trim()}\n${add}` : add;
                        return merged.slice(0, 4000);
                      });
                    }
                  } else if (/^@[\w.-]+\s*$/.test(picked)) {
                    setDraft((prev) => {
                      const base = prev.trimEnd();
                      const mention = picked.trim();
                      const next = base ? `${base} ${mention} ` : `${mention} `;
                      return next.slice(0, 4000);
                    });
                  } else {
                    setDraft((prev) => {
                      const merged = prev.trim() ? `${prev.trim()}\n${picked}` : picked;
                      return merged.slice(0, 4000);
                    });
                  }
                  setAttachOpen(false);
                  window.setTimeout(() => composeInputRef.current?.focus(), 40);
                }}
              />
            </>
          )}
        </section>
      </div>

      {composeOpen ? (
        <div
          className="ii1-msgs__compose-modal"
          role="dialog"
          aria-modal="true"
          aria-label={II1_LINE_CHAINS_NEW_LABEL}
        >
          <button
            type="button"
            className="ii1-msgs__compose-backdrop"
            aria-label="Close"
            onClick={() => {
              setComposeOpen(false);
              setComposeQuery("");
            }}
          />
          <div className="ii1-msgs__compose-panel">
            <header className="ii1-msgs__compose-head">
              <h2>{composeMode === "group" ? II1_LINE_CHAINS_NEW_GROUP_LABEL : II1_LINE_CHAINS_NEW_LABEL}</h2>
              <button
                type="button"
                className="ii1-msgs__compose-close"
                onClick={() => {
                  setComposeOpen(false);
                  setComposeQuery("");
                }}
              >
                Close
              </button>
            </header>
            <div className="ii1-msgs__compose-modes">
              <button
                type="button"
                className={`ii1-msgs__compose-mode${composeMode === "direct" ? " is-active" : ""}`}
                onClick={() => setComposeMode("direct")}
              >
                Chain
              </button>
              {canCreateGroup ? (
                <button
                  type="button"
                  className={`ii1-msgs__compose-mode${composeMode === "group" ? " is-active" : ""}`}
                  onClick={() => setComposeMode("group")}
                >
                  Group chain
                </button>
              ) : null}
            </div>
            <p className="ii1-msgs__compose-hint">
              {composeMode === "group"
                ? "Private group chain. Everyone in the chain can Line together."
                : "Private chain with one person. Not posted to the public Lines feed."}
            </p>
            {composeMode === "group" ? (
              <>
                <input
                  className="ii1-msgs__group-name"
                  value={groupName}
                  onChange={(e) => setGroupName(e.target.value)}
                  placeholder="Group name"
                  aria-label="Group name"
                />
                {groupMembers.length > 0 ? (
                  <div className="ii1-msgs__compose-chips">
                    {groupMembers.map((m) => (
                      <span key={m.handle} className="ii1-msgs__compose-chip">
                        @{m.handle}
                        <button
                          type="button"
                          aria-label={`Remove @${m.handle}`}
                          onClick={() =>
                            setGroupMembers((prev) => prev.filter((p) => p.handle !== m.handle))
                          }
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                ) : null}
              </>
            ) : null}
            <div className="ii1-msgs__compose-scroll">
              <label className="ii1-msgs__search ii1-msgs__search--compose">
                <span className="sr-only">Search people</span>
                <input
                  type="search"
                  className="ii1-msgs__search-input"
                  placeholder="Search by handle or name"
                  value={composeQuery}
                  onChange={(e) => setComposeQuery(e.target.value)}
                  autoFocus
                />
              </label>
              <ul className="ii1-msgs__compose-list">
                {composePeers.length === 0 ? (
                  <li className="ii1-msgs__hint">Search for someone to Line.</li>
                ) : (
                  composePeers.map((p) => {
                    const src = sanitizeAvatarUrl(p.avatarUrl);
                    return (
                      <li key={p.handle}>
                        <button
                          type="button"
                          className="ii1-msgs__compose-row"
                          disabled={composeBusy === p.handle || groupBusy}
                          onClick={() => {
                            if (composeMode === "group") {
                              setGroupMembers((prev) =>
                                prev.some((m) => m.handle === p.handle) ? prev : [...prev, p],
                              );
                              return;
                            }
                            void startComposeWith(p.handle);
                          }}
                        >
                          <span className="ii1-msgs__avatar" aria-hidden>
                            {src ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img src={src} alt="" />
                            ) : (
                              <span className="ii1-msgs__avatar-fallback">
                                {peerInitials(p.displayName)}
                              </span>
                            )}
                          </span>
                          <span className="ii1-msgs__compose-meta">
                            <strong>{p.displayName}</strong>
                            <small>@{p.handle}</small>
                          </span>
                        </button>
                      </li>
                    );
                  })
                )}
              </ul>
            </div>
            {composeMode === "group" ? (
              <button
                type="button"
                className="ii1-msgs__compose-create"
                disabled={groupBusy || !groupName.trim() || groupMembers.length === 0}
                onClick={() => void createGroupChain()}
              >
                {groupBusy ? "Creating…" : "Create group chain"}
              </button>
            ) : null}
          </div>
        </div>
      ) : null}

      {status ? (
        <p className="ii1-msgs__toast" role="status">
          {status}
        </p>
      ) : null}
    </section>
  );
}
