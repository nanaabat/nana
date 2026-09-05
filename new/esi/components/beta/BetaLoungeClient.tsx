"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent } from "react";
import { BETA_LOUNGE_CHANNELS } from "@/lib/beta/lounge-channels";
import {
  dmFeedKey,
  type BetaLoungeFeedKey,
} from "@/lib/beta/lounge-feed-keys";
import { hostDisplayName } from "@/lib/scheduling/beta-intro-config";
import { apiErrorMessage, readJsonResponse } from "@/lib/api/read-json-response";
import { ChatAlertsBar } from "@/components/chat/ChatAlertsBar";
import { ChatMentionComposer } from "@/components/chat/ChatMentionComposer";
import { ChatMessageText } from "@/components/chat/ChatMessageText";
import { ChatUnreadBadge } from "@/components/chat/ChatUnreadBadge";
import { chatExternalLinks } from "@/lib/chat/external-links";
import { loungeChainInboxHref } from "@/lib/projects/line";
import {
  listBetaDrafts,
  readBetaDraft,
  writeBetaDraft,
} from "@/lib/chat/beta-lounge-drafts";
import {
  notificationCopy,
  pickMessagesForNotification,
  readBrowserNotifyEnabled,
  showBrowserChatNotification,
} from "@/lib/chat/browser-notifications";
import {
  formatInstagramMediaHint,
  INSTAGRAM_MEDIA_ACCEPT,
  INSTAGRAM_MEDIA_MAX_PER_POST,
  validateInstagramMediaBatch,
  validateInstagramMediaFile,
} from "@/lib/media/instagram-limits";

type FeedAttachment = {
  id: string;
  content_type: string;
  byte_size: number;
  original_filename: string | null;
  view_url: string | null;
};

type FeedMessage = {
  id: string;
  type: "thread" | "reply";
  thread_id: string;
  author_user_id?: string;
  author_email?: string;
  author_name: string;
  author_initial: string;
  body: string;
  is_staff: boolean;
  created_at: string;
  reply_count?: number;
  thread_title?: string;
  status?: "open" | "resolved";
  attachments?: FeedAttachment[];
};

type InboxItem = {
  id: string;
  feed_key: string;
  channel_label: string;
  thread_id: string;
  author_name: string;
  body: string;
  created_at: string;
};

type MentionItem = {
  id: string;
  feed_key: string;
  channel_label: string;
  author_email: string;
  body_preview: string;
  created_at: string;
};

type UnreadSummary = {
  total: number;
  inbox_unread: number;
  mentions_unread: number;
  by_feed: Record<string, number>;
};

type DmThread = {
  id: string;
  peer_key: string;
  peer_name: string;
  last_preview: string | null;
};

type CustomChannel = {
  slug: string;
  label: string;
  description: string;
  feed_key: string;
};

type RosterMember = {
  peer_key: string;
  name: string;
  group: "team" | "beta";
  handles: string[];
  email?: string;
};

type SideView = "chat" | "book" | "kit";

type ChatNav =
  | { kind: "inbox" }
  | { kind: "mentions" }
  | { kind: "drafts" }
  | { kind: "feed"; key: BetaLoungeFeedKey; label: string; description: string };

type Slot = { startsAt: string; hostName: string };

type Props = {
  userId: string;
  userEmail: string;
  isStaff: boolean;
  initialView?: SideView;
};

async function downloadLoungeMedia(url: string, filename: string) {
  const res = await fetch(url);
  if (!res.ok) throw new Error("Download failed");
  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = objectUrl;
  a.download = filename || "lounge-media";
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(objectUrl);
}

function LoungeMediaItem({
  att,
}: {
  att: FeedAttachment;
}) {
  const [loaded, setLoaded] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const isVideo = att.content_type.startsWith("video/");
  const filename =
    att.original_filename?.trim() ||
    (isVideo ? "lounge-video.mp4" : "lounge-image.jpg");

  useEffect(() => {
    if (!expanded) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setExpanded(false);
    };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [expanded]);

  async function onDownload(e: MouseEvent) {
    e.stopPropagation();
    if (!att.view_url || downloading) return;
    setDownloading(true);
    try {
      await downloadLoungeMedia(att.view_url, filename);
    } catch {
      // Fallback: open in a new tab if blob download is blocked.
      window.open(att.view_url, "_blank", "noopener,noreferrer");
    } finally {
      setDownloading(false);
    }
  }

  if (!att.view_url) {
    return (
      <p className="esi-beta-slack__media-missing">
        {att.original_filename ?? "Media unavailable"}
      </p>
    );
  }

  return (
    <>
      <button
        type="button"
        className={`esi-beta-slack__media-frame${loaded ? "" : " is-loading"}`}
        onClick={() => setExpanded(true)}
        aria-label={isVideo ? "Expand video" : "Expand image"}
      >
        {isVideo ? (
          <video
            className="esi-beta-slack__media-video"
            controls
            preload="metadata"
            src={att.view_url}
            onLoadedData={() => setLoaded(true)}
            onClick={(e) => e.stopPropagation()}
          />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            className="esi-beta-slack__media-image"
            src={att.view_url}
            alt={att.original_filename ?? "Shared image"}
            loading="eager"
            decoding="async"
            onLoad={() => setLoaded(true)}
          />
        )}
      </button>

      {expanded ? (
        <div
          className="esi-beta-slack__lightbox"
          role="dialog"
          aria-modal="true"
          aria-label={isVideo ? "Expanded video" : "Expanded image"}
          onClick={() => setExpanded(false)}
        >
          <div
            className="esi-beta-slack__lightbox-panel"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="esi-beta-slack__lightbox-bar">
              <p className="esi-beta-slack__lightbox-name">{filename}</p>
              <div className="esi-beta-slack__lightbox-actions">
                <button type="button" onClick={(e) => void onDownload(e)} disabled={downloading}>
                  {downloading ? "Downloading…" : "Download"}
                </button>
                <button type="button" onClick={() => setExpanded(false)}>
                  Close
                </button>
              </div>
            </div>
            <div className="esi-beta-slack__lightbox-body">
              {isVideo ? (
                <video
                  className="esi-beta-slack__lightbox-media"
                  controls
                  autoPlay
                  src={att.view_url}
                />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  className="esi-beta-slack__lightbox-media"
                  src={att.view_url}
                  alt={att.original_filename ?? "Shared image"}
                />
              )}
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}

function formatTime(iso: string) {
  const d = new Date(iso);
  const now = new Date();
  const sameDay = d.toDateString() === now.toDateString();
  if (sameDay) {
    return d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  }
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

function formatSlot(iso: string) {
  return new Date(iso).toLocaleString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "America/New_York",
  });
}

const KIT_LINKS = [
  { href: "/studio", label: "Time machine" },
  { href: "/projects", label: "Vaults" },
  { href: "/activity", label: "Pulse" },
  { href: "/account/plan", label: "Plan" },
  { href: "/download/desktop", label: "Desktop" },
  { href: "/changelog", label: "Changelog" },
] as const;

export function BetaLoungeClient({ userId, userEmail, isStaff, initialView }: Props) {
  const [view, setView] = useState<SideView>(initialView ?? "chat");
  const [chatNav, setChatNav] = useState<ChatNav>({
    kind: "feed",
    key: "general",
    label: "general",
    description: BETA_LOUNGE_CHANNELS[0].description,
  });
  const [customChannels, setCustomChannels] = useState<CustomChannel[]>([]);
  const [messages, setMessages] = useState<FeedMessage[]>([]);
  const [inbox, setInbox] = useState<InboxItem[]>([]);
  const [mentions, setMentions] = useState<MentionItem[]>([]);
  const [unread, setUnread] = useState<UnreadSummary>({
    total: 0,
    inbox_unread: 0,
    mentions_unread: 0,
    by_feed: {},
  });
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [dmThreads, setDmThreads] = useState<DmThread[]>([]);
  const [teamRoster, setTeamRoster] = useState<RosterMember[]>([]);
  const [betaRoster, setBetaRoster] = useState<RosterMember[]>([]);
  const [drafts, setDrafts] = useState<{ feedKey: string; preview: string }[]>([]);
  const [showNewDm, setShowNewDm] = useState<"team" | "beta" | false>(false);
  const [creatingChannel, setCreatingChannel] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [pendingFiles, setPendingFiles] = useState<File[]>([]);
  const [replyThread, setReplyThread] = useState<FeedMessage | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState("");
  const [editing, setEditing] = useState(false);
  const [sending, setSending] = useState(false);
  const [slots, setSlots] = useState<Slot[]>([]);
  const [activeBooking, setActiveBooking] = useState<{ id: string; starts_at: string } | null>(null);
  const [setupMessage, setSetupMessage] = useState<string | null>(null);
  const feedRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const lastTsRef = useRef<string | null>(null);
  const seenIdsRef = useRef<Set<string>>(new Set());

  const builtInChannels = BETA_LOUNGE_CHANNELS.filter((c) => !c.staffOnly || isStaff);
  const feedKey = chatNav.kind === "feed" ? chatNav.key : null;
  const mentionRoster = useMemo(
    () =>
      [...teamRoster, ...betaRoster].map((m) => ({
        email: m.email ?? m.peer_key,
        name: m.name,
        handles: m.handles,
      })),
    [teamRoster, betaRoster]
  );

  const markFeedRead = useCallback(async (key: string) => {
    try {
      await fetch("/api/beta/lounge/read", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ feed_key: key }),
      });
    } catch {
      /* optional */
    }
  }, []);

  const scrollToBottom = useCallback(() => {
    const el = feedRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, []);

  const refreshMeta = useCallback(async () => {
    try {
      const [inboxRes, dmRes, membersRes, channelsRes, unreadRes, mentionsRes] = await Promise.all([
        fetch("/api/beta/lounge/inbox", { credentials: "include" }),
        fetch("/api/beta/lounge/dms", { credentials: "include" }),
        fetch("/api/beta/lounge/members", { credentials: "include" }),
        fetch("/api/beta/lounge/channels", { credentials: "include" }),
        fetch("/api/beta/lounge/unread", { credentials: "include" }),
        fetch("/api/beta/lounge/mentions", { credentials: "include" }),
      ]);
      const inboxData = await readJsonResponse(inboxRes);
      const dmData = await readJsonResponse(dmRes);
      const membersData = await readJsonResponse(membersRes);
      const channelsData = await readJsonResponse(channelsRes);
      const unreadData = await readJsonResponse(unreadRes);
      const mentionsData = await readJsonResponse(mentionsRes);
      if (inboxRes.ok) setInbox((inboxData.items as InboxItem[]) ?? []);
      if (dmRes.ok) setDmThreads((dmData.threads as DmThread[]) ?? []);
      if (membersRes.ok) {
        setTeamRoster((membersData.team as RosterMember[]) ?? []);
        setBetaRoster((membersData.beta as RosterMember[]) ?? []);
      }
      if (channelsRes.ok) setCustomChannels((channelsData.channels as CustomChannel[]) ?? []);
      if (unreadRes.ok && unreadData.unread) setUnread(unreadData.unread as UnreadSummary);
      if (mentionsRes.ok) setMentions((mentionsData.items as MentionItem[]) ?? []);
      setDrafts(listBetaDrafts());
    } catch {
      /* optional meta */
    }
  }, []);

  const loadFeed = useCallback(
    async (silent = false) => {
      if (view !== "chat" || chatNav.kind !== "feed" || !feedKey) return;
      if (!silent) setLoading(true);
      try {
        const params = new URLSearchParams({ channel: feedKey });
        if (silent && lastTsRef.current) params.set("since", lastTsRef.current);
        const res = await fetch(`/api/beta/lounge/feed?${params}`, { credentials: "include" });
        const data = await readJsonResponse(res);
        if (!res.ok) throw new Error(apiErrorMessage(data, "Could not load messages"));
        if (data.setup_required) {
          setSetupMessage(typeof data.setup_message === "string" ? data.setup_message : null);
        } else {
          setSetupMessage(null);
        }
        const incoming: FeedMessage[] = (data.messages as FeedMessage[] | undefined) ?? [];
        if (silent && lastTsRef.current) {
          if (incoming.length) {
            setMessages((prev) => {
              const ids = new Set(prev.map((m) => m.id));
              const merged = [...prev, ...incoming.filter((m) => !ids.has(m.id))];
              return merged.sort((a, b) => a.created_at.localeCompare(b.created_at));
            });
          }
        } else {
          setMessages(incoming);
        }
        if (incoming.length) lastTsRef.current = incoming[incoming.length - 1]?.created_at ?? null;
        if (!silent) setError(null);

        if (readBrowserNotifyEnabled()) {
          for (const msg of pickMessagesForNotification(incoming, seenIdsRef.current, userEmail)) {
            const copy = notificationCopy(msg, chatNav.label);
            showBrowserChatNotification({
              ...copy,
              tag: `lounge-${feedKey}-${msg.id}`,
              href: "/beta-lounge",
            });
          }
        }
        for (const m of incoming) seenIdsRef.current.add(m.id);
      } catch (e) {
        if (!silent) setError(e instanceof Error ? e.message : "Load failed");
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [view, chatNav, feedKey, userEmail]
  );

  useEffect(() => {
    void refreshMeta();
  }, [refreshMeta]);

  useEffect(() => {
    if (view !== "chat" || chatNav.kind !== "feed" || !feedKey) return;
    lastTsRef.current = null;
    seenIdsRef.current = new Set();
    setReplyThread(null);
    setDraft(readBetaDraft(feedKey));
    void loadFeed();
  }, [view, chatNav, feedKey, loadFeed]);

  useEffect(() => {
    if (view !== "chat" || chatNav.kind !== "feed") return;
    scrollToBottom();
  }, [messages, view, chatNav.kind, scrollToBottom]);

  useEffect(() => {
    if (view !== "chat") return;
    const timer = setInterval(() => {
      void refreshMeta();
      if (chatNav.kind === "feed") void loadFeed(true);
    }, 5000);
    return () => clearInterval(timer);
  }, [view, chatNav.kind, loadFeed, refreshMeta]);

  useEffect(() => {
    if (view !== "chat") return;
    if (chatNav.kind === "inbox") {
      void markFeedRead("__inbox__").then(() => refreshMeta());
    } else if (chatNav.kind === "mentions") {
      void markFeedRead("__mentions__").then(() => refreshMeta());
    } else if (chatNav.kind === "feed" && feedKey) {
      void markFeedRead(feedKey).then(() => refreshMeta());
    }
  }, [view, chatNav.kind, feedKey, markFeedRead, refreshMeta]);

  useEffect(() => {
    if (view !== "chat" || chatNav.kind !== "feed" || !feedKey) return;
    writeBetaDraft(feedKey, draft);
    setDrafts(listBetaDrafts());
  }, [draft, feedKey, view, chatNav.kind]);

  useEffect(() => {
    if (view !== "book") return;
    void fetch("/api/beta/intro-slots")
      .then((r) => r.json())
      .then((d) => setSlots(d.slots ?? []));
    void fetch("/api/beta/lounge/status", { credentials: "include" })
      .then((r) => r.json())
      .then((d) => setActiveBooking(d.bookings?.[0] ?? null));
  }, [view]);

  function openFeed(key: BetaLoungeFeedKey, label: string, description: string) {
    setView("chat");
    setChatNav({ kind: "feed", key, label, description });
    setShowNewDm(false);
    setMobileNavOpen(false);
  }

  function openMentionItem(item: MentionItem) {
    const label = item.channel_label.replace(/^[@#]/, "");
    openFeed(item.feed_key as BetaLoungeFeedKey, label, "Mention");
  }

  function openInboxItem(item: InboxItem) {
    const label = item.channel_label.replace(/^[@#]/, "");
    openFeed(item.feed_key as BetaLoungeFeedKey, label, "Reply from inbox");
  }

  function openDraftItem(key: string) {
    if (key.startsWith("dm:")) {
      const thread = dmThreads.find((t) => dmFeedKey(t.id) === key);
      openFeed(key as BetaLoungeFeedKey, thread?.peer_name ?? "DM", "Draft");
      return;
    }
    const builtIn = builtInChannels.find((c) => c.id === key);
    if (builtIn) {
      openFeed(builtIn.id as BetaLoungeFeedKey, builtIn.label, builtIn.description);
      return;
    }
    const custom = customChannels.find((c) => c.feed_key === key);
    openFeed(key as BetaLoungeFeedKey, custom?.label ?? key, custom?.description ?? "");
  }

  async function startDm(peerKey: string, peerName: string) {
    setSending(true);
    try {
      const res = await fetch("/api/beta/lounge/dms", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ peer_key: peerKey }),
      });
      const data = await readJsonResponse(res);
      if (!res.ok) throw new Error(apiErrorMessage(data, "Could not start DM"));
      const thread = data.thread as { id: string; feed_key: string };
      openFeed(thread.feed_key as BetaLoungeFeedKey, peerName, `Private message with ${peerName}`);
      setShowNewDm(false);
      await refreshMeta();
    } catch (e) {
      setError(e instanceof Error ? e.message : "DM failed");
    } finally {
      setSending(false);
    }
  }

  async function createChannel() {
    const label = window.prompt("Channel name");
    if (!label?.trim()) return;
    setCreatingChannel(true);
    setError(null);
    try {
      const res = await fetch("/api/beta/lounge/channels", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ label: label.trim() }),
      });
      const data = await readJsonResponse(res);
      if (!res.ok) throw new Error(apiErrorMessage(data, "Could not create channel"));
      const ch = data.channel as CustomChannel;
      setCustomChannels((prev) => [...prev, ch]);
      openFeed(ch.feed_key as BetaLoungeFeedKey, ch.label, ch.description || "Custom channel");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Create channel failed");
    } finally {
      setCreatingChannel(false);
    }
  }

  function onPickMedia(files: FileList | null) {
    if (!files?.length) return;
    const next = [...pendingFiles, ...Array.from(files)].slice(0, INSTAGRAM_MEDIA_MAX_PER_POST);
    const batch = validateInstagramMediaBatch(
      next.map((f) => ({ contentType: f.type || "application/octet-stream", byteSize: f.size })),
    );
    if (!batch.ok) {
      setError(batch.message);
      return;
    }
    setError(null);
    setPendingFiles(next);
  }

  function removePendingFile(index: number) {
    setPendingFiles((prev) => prev.filter((_, i) => i !== index));
  }

  async function uploadPendingMedia(files: File[]) {
    const uploaded: Array<{
      storage_path: string;
      content_type: string;
      byte_size: number;
      original_filename: string;
    }> = [];

    for (const file of files) {
      const validation = validateInstagramMediaFile({
        contentType: file.type || "application/octet-stream",
        byteSize: file.size,
      });
      if (!validation.ok) throw new Error(validation.message);

      const presignRes = await fetch("/api/beta/lounge/media/presign", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content_type: validation.mime,
          byte_size: file.size,
          original_filename: file.name,
        }),
      });
      const presignData = await readJsonResponse(presignRes);
      if (!presignRes.ok) throw new Error(apiErrorMessage(presignData, "Could not prepare upload"));

      const signedUrl = String(presignData.signedUrl ?? "");
      const storagePath = String(presignData.storage_path ?? "");
      if (!signedUrl || !storagePath) throw new Error("Upload slot missing signed URL");

      const put = await fetch(signedUrl, {
        method: "PUT",
        headers: {
          "Content-Type": validation.mime,
          "x-upsert": "false",
        },
        body: file,
      });
      if (!put.ok) {
        throw new Error(`Upload failed for ${file.name} (${put.status})`);
      }

      uploaded.push({
        storage_path: storagePath,
        content_type: validation.mime,
        byte_size: file.size,
        original_filename: file.name,
      });
    }

    return uploaded;
  }

  function beginEdit(msg: FeedMessage) {
    setEditingId(msg.id);
    setEditDraft(msg.body.trim() === "" ? "" : msg.body);
    setError(null);
  }

  async function saveEdit() {
    if (chatNav.kind !== "feed" || !feedKey || !editingId) return;
    const text = editDraft.trim();
    if (!text || editing) return;
    setEditing(true);
    setError(null);
    try {
      const res = await fetch("/api/beta/lounge/messages", {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          channel: feedKey,
          message_id: editingId,
          message: text,
        }),
      });
      const data = await readJsonResponse(res);
      if (!res.ok) throw new Error(apiErrorMessage(data, "Edit failed"));
      setEditingId(null);
      setEditDraft("");
      lastTsRef.current = null;
      await loadFeed();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Edit failed");
    } finally {
      setEditing(false);
    }
  }

  async function sendMessage() {
    if (chatNav.kind !== "feed" || !feedKey) return;
    const text = draft.trim();
    if ((!text && pendingFiles.length === 0) || sending) return;
    setSending(true);
    setError(null);
    try {
      const media = pendingFiles.length > 0 ? await uploadPendingMedia(pendingFiles) : [];

      const res = await fetch("/api/beta/lounge/messages", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          channel: feedKey,
          message: text,
          thread_id: replyThread?.thread_id,
          media,
        }),
      });
      const data = await readJsonResponse(res);
      if (!res.ok) throw new Error(apiErrorMessage(data, "Send failed"));
      setDraft("");
      setPendingFiles([]);
      if (fileInputRef.current) fileInputRef.current.value = "";
      writeBetaDraft(feedKey, "");
      setReplyThread(null);
      lastTsRef.current = null;
      await loadFeed();
      await refreshMeta();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Send failed");
    } finally {
      setSending(false);
    }
  }

  async function bookSlot(startsAt: string) {
    setSending(true);
    try {
      const res = await fetch("/api/beta/office-book", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ startsAt }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Booking failed");
      setActiveBooking({ id: data.booking.id, starts_at: data.booking.startsAt });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Booking failed");
    } finally {
      setSending(false);
    }
  }

  function onComposerKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void sendMessage();
    }
  }

  const headerPrefix = chatNav.kind === "feed" && chatNav.key.startsWith("dm:") ? "@" : "#";
  const isFeedActive = (key: string) => view === "chat" && chatNav.kind === "feed" && chatNav.key === key;

  return (
    <div className={`esi-beta-slack${mobileNavOpen ? " is-mobile-nav-open" : ""}`}>
      <aside className="esi-beta-slack__sidebar" aria-label="Channels">
        <div className="esi-beta-slack__workspace">
          <p className="esi-beta-slack__workspace-name">Esi Beta</p>
          <p className="esi-beta-slack__workspace-you">{userEmail}</p>
          <p className="esi-beta-slack__workspace-you">
            <Link href={loungeChainInboxHref()}>Open Lounge Line</Link>
          </p>
        </div>

        {view === "chat" ? (
        <>
        <nav className="esi-beta-slack__channels">
          <p className="esi-beta-slack__channels-label">You</p>
          <button
            type="button"
            className={`esi-beta-slack__channel${view === "chat" && chatNav.kind === "inbox" ? " is-active" : ""}`}
            onClick={() => {
              setView("chat");
              setChatNav({ kind: "inbox" });
              setMobileNavOpen(false);
            }}
          >
            📥 Inbox
            <ChatUnreadBadge count={unread.inbox_unread} />
          </button>
          <button
            type="button"
            className={`esi-beta-slack__channel${view === "chat" && chatNav.kind === "mentions" ? " is-active" : ""}`}
            onClick={() => {
              setView("chat");
              setChatNav({ kind: "mentions" });
              setMobileNavOpen(false);
            }}
          >
            @ Mentions
            <ChatUnreadBadge count={unread.mentions_unread} />
          </button>
          <button
            type="button"
            className={`esi-beta-slack__channel${view === "chat" && chatNav.kind === "drafts" ? " is-active" : ""}`}
            onClick={() => {
              setView("chat");
              setDrafts(listBetaDrafts());
              setChatNav({ kind: "drafts" });
              setMobileNavOpen(false);
            }}
          >
            📝 Drafts{drafts.length ? ` (${drafts.length})` : ""}
          </button>
        </nav>

        <nav className="esi-beta-slack__channels">
          <p className="esi-beta-slack__channels-label">Channels</p>
          {builtInChannels.map((ch) => (
            <button
              key={ch.id}
              type="button"
              className={`esi-beta-slack__channel${isFeedActive(ch.id) ? " is-active" : ""}`}
              onClick={() => openFeed(ch.id as BetaLoungeFeedKey, ch.label, ch.description)}
            >
              <span className="esi-beta-slack__hash">#</span>
              {ch.label}
              <ChatUnreadBadge count={unread.by_feed[ch.id]} />
            </button>
          ))}
          {customChannels.map((ch) => (
            <button
              key={ch.feed_key}
              type="button"
              className={`esi-beta-slack__channel${isFeedActive(ch.feed_key) ? " is-active" : ""}`}
              onClick={() => openFeed(ch.feed_key as BetaLoungeFeedKey, ch.label, ch.description)}
            >
              <span className="esi-beta-slack__hash">#</span>
              {ch.label}
              <ChatUnreadBadge count={unread.by_feed[ch.feed_key]} />
            </button>
          ))}
          <button
            type="button"
            className="esi-beta-slack__channel esi-beta-slack__channel--indent"
            disabled={creatingChannel}
            onClick={() => void createChannel()}
          >
            ＋ Create channel
          </button>
        </nav>

        <nav className="esi-beta-slack__channels esi-beta-slack__channels--grow">
          <p className="esi-beta-slack__channels-label">Direct messages</p>
          <button
            type="button"
            className="esi-beta-slack__channel"
            onClick={() => setShowNewDm((v) => (v === "team" ? false : "team"))}
          >
            ＋ Message Esi team
          </button>
          {showNewDm === "team"
            ? teamRoster.map((m) => (
                <button
                  key={m.peer_key}
                  type="button"
                  className="esi-beta-slack__channel esi-beta-slack__channel--indent"
                  disabled={sending}
                  onClick={() => void startDm(m.peer_key, m.name)}
                >
                  @{m.name}
                </button>
              ))
            : null}
          <button
            type="button"
            className="esi-beta-slack__channel"
            onClick={() => setShowNewDm((v) => (v === "beta" ? false : "beta"))}
          >
            ＋ Message beta engineer
          </button>
          {showNewDm === "beta"
            ? betaRoster.map((m) => (
                <button
                  key={m.peer_key}
                  type="button"
                  className="esi-beta-slack__channel esi-beta-slack__channel--indent"
                  disabled={sending}
                  onClick={() => void startDm(m.peer_key, m.name)}
                >
                  @{m.name}
                </button>
              ))
            : null}
          {dmThreads.map((dm) => (
            <button
              key={dm.id}
              type="button"
              className={`esi-beta-slack__channel${isFeedActive(dmFeedKey(dm.id)) ? " is-active" : ""}`}
              onClick={() =>
                openFeed(dmFeedKey(dm.id) as BetaLoungeFeedKey, dm.peer_name, `Private with ${dm.peer_name}`)
              }
            >
              @{dm.peer_name}
              <ChatUnreadBadge count={unread.by_feed[dmFeedKey(dm.id)]} />
            </button>
          ))}
        </nav>
        </>
        ) : null}

        <nav className="esi-beta-slack__footer-nav">
          <button
            type="button"
            className={`esi-beta-slack__channel${view === "book" ? " is-active" : ""}`}
            onClick={() => setView("book")}
          >
            📅 Book help
          </button>
          <button
            type="button"
            className={`esi-beta-slack__channel${view === "kit" ? " is-active" : ""}`}
            onClick={() => setView("kit")}
          >
            🧰 Beta kit
          </button>
        </nav>
      </aside>

      <div className="esi-beta-slack__main">
        <button
          type="button"
          className="esi-beta-slack__mobile-nav-toggle"
          aria-expanded={mobileNavOpen}
          onClick={() => setMobileNavOpen((v) => !v)}
        >
          {mobileNavOpen ? "Close menu" : "Channels"}
        </button>

        {view === "chat" && chatNav.kind === "mentions" ? (
          <div className="esi-beta-slack__panel esi-team-chat__panel">
            <h1>Mentions</h1>
            <p className="esi-beta-lounge__hint">Messages where someone @mentioned you.</p>
            {!mentions.length ? (
              <p className="esi-beta-lounge__empty">No mentions yet.</p>
            ) : (
              <ul className="esi-team-chat__inbox">
                {mentions.map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      className="esi-team-chat__inbox-item"
                      onClick={() => openMentionItem(item)}
                    >
                      <strong>{item.channel_label}</strong>
                      <span className="esi-team-chat__inbox-meta">{formatTime(item.created_at)}</span>
                      <span className="esi-team-chat__inbox-preview">{item.body_preview}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : null}

        {view === "chat" && chatNav.kind === "inbox" ? (
          <div className="esi-beta-slack__panel esi-team-chat__panel">
            <h1>Inbox</h1>
            <p className="esi-beta-lounge__hint">
              Replies to your posts, private messages, and threads you joined.
            </p>
            {!inbox.length ? (
              <p className="esi-beta-lounge__empty">Nothing new you are caught up.</p>
            ) : (
              <ul className="esi-team-chat__inbox">
                {inbox.map((item) => (
                  <li key={item.id}>
                    <button type="button" className="esi-team-chat__inbox-item" onClick={() => openInboxItem(item)}>
                      <strong>{item.author_name}</strong>
                      <span className="esi-team-chat__inbox-meta">
                        {item.channel_label} · {formatTime(item.created_at)}
                      </span>
                      <span className="esi-team-chat__inbox-preview">{item.body.slice(0, 120)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : null}

        {view === "chat" && chatNav.kind === "drafts" ? (
          <div className="esi-beta-slack__panel esi-team-chat__panel">
            <h1>Drafts</h1>
            <p className="esi-beta-lounge__hint">Unsent messages saved on this device.</p>
            {!drafts.length ? (
              <p className="esi-beta-lounge__empty">No drafts.</p>
            ) : (
              <ul className="esi-team-chat__inbox">
                {drafts.map((d) => (
                  <li key={d.feedKey}>
                    <button type="button" className="esi-team-chat__inbox-item" onClick={() => openDraftItem(d.feedKey)}>
                      <strong>
                        {d.feedKey.startsWith("dm:") ? "Direct message" : `#${d.feedKey.replace(/^custom:/, "")}`}
                      </strong>
                      <span className="esi-team-chat__inbox-preview">{d.preview}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : null}

        {view === "chat" && chatNav.kind === "feed" ? (
          <>
            <header className="esi-beta-slack__header">
              <span className="esi-beta-slack__hash">{headerPrefix}</span>
              <div>
                <h1>{chatNav.label}</h1>
                <p>{chatNav.description}</p>
              </div>
            </header>

            <ChatAlertsBar channelLabel={chatNav.label} context="lounge" />

            {error ? <p className="esi-beta-lounge__error esi-beta-slack__error">{error}</p> : null}
            {setupMessage ? (
              <p className="esi-beta-lounge__error esi-beta-slack__error esi-beta-slack__setup">{setupMessage}</p>
            ) : null}

            <div className="esi-beta-slack__feed" ref={feedRef}>
              {loading && !messages.length ? (
                <p className="esi-beta-lounge__empty">Loading messages…</p>
              ) : !messages.length ? (
                <p className="esi-beta-lounge__empty">
                  No messages yet say hi or ask for help. Shift+Enter for a new line.
                </p>
              ) : (
                messages.map((msg) => (
                  <article
                    key={msg.id}
                    className={`esi-beta-slack__msg${msg.is_staff ? " is-staff" : ""}${msg.type === "reply" ? " is-reply" : ""}`}
                  >
                    <div className="esi-beta-slack__avatar" aria-hidden>
                      {msg.author_initial}
                    </div>
                    <div className="esi-beta-slack__msg-body">
                      <header className="esi-beta-slack__msg-head">
                        <strong>{msg.author_name}</strong>
                        {msg.is_staff ? <span className="esi-beta-slack__badge">Team</span> : null}
                        <time dateTime={msg.created_at}>{formatTime(msg.created_at)}</time>
                        {msg.type === "thread" && msg.status === "resolved" ? (
                          <span className="esi-beta-slack__resolved">resolved</span>
                        ) : null}
                      </header>
                      {msg.type === "thread" && msg.thread_title && msg.thread_title !== msg.body.slice(0, 120) ? (
                        <p className="esi-beta-slack__thread-title">{msg.thread_title}</p>
                      ) : null}
                      {editingId === msg.id ? (
                        <div>
                          <textarea
                            className="esi-beta-slack__edit-box"
                            rows={3}
                            value={editDraft}
                            onChange={(e) => setEditDraft(e.target.value)}
                            disabled={editing}
                          />
                          <div className="esi-beta-slack__edit-actions">
                            <button type="button" disabled={editing || !editDraft.trim()} onClick={() => void saveEdit()}>
                              Save
                            </button>
                            <button
                              type="button"
                              disabled={editing}
                              onClick={() => {
                                setEditingId(null);
                                setEditDraft("");
                              }}
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : msg.body.trim() ? (
                        <ChatMessageText body={msg.body} roster={mentionRoster} />
                      ) : null}
                      {msg.attachments?.length ? (
                        <div className="esi-beta-slack__media-grid" aria-label="Shared media">
                          {msg.attachments.map((att) => (
                            <LoungeMediaItem key={att.id} att={att} />
                          ))}
                        </div>
                      ) : null}
                      <div className="esi-beta-slack__msg-actions">
                        {msg.type === "thread" ? (
                          <button
                            type="button"
                            className="esi-beta-slack__thread-btn"
                            onClick={() => setReplyThread(msg)}
                          >
                            {msg.reply_count ? `${msg.reply_count} replies` : "Reply in thread"}
                          </button>
                        ) : null}
                        {msg.author_user_id === userId && editingId !== msg.id ? (
                          <button type="button" className="esi-beta-slack__edit-btn" onClick={() => beginEdit(msg)}>
                            Edit
                          </button>
                        ) : null}
                      </div>
                    </div>
                  </article>
                ))
              )}
            </div>

            <div className="esi-beta-slack__composer-wrap">
              {replyThread ? (
                <div className="esi-beta-slack__replying">
                  Replying in thread · {replyThread.thread_title ?? replyThread.body.slice(0, 60)}
                  <button type="button" onClick={() => setReplyThread(null)}>
                    Cancel
                  </button>
                </div>
              ) : null}
              {pendingFiles.length ? (
                <ul className="esi-beta-slack__pending-media" aria-label="Attached media">
                  {pendingFiles.map((file, index) => (
                    <li key={`${file.name}-${file.size}-${index}`}>
                      <span>{file.name}</span>
                      <button type="button" onClick={() => removePendingFile(index)} disabled={sending}>
                        Remove
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}
              <div className="esi-beta-slack__composer">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept={INSTAGRAM_MEDIA_ACCEPT}
                  multiple
                  className="esi-beta-slack__file-input"
                  aria-label="Attach images or videos"
                  onChange={(e) => {
                    onPickMedia(e.target.files);
                    e.target.value = "";
                  }}
                />
                <button
                  type="button"
                  className="esi-beta-slack__attach-btn"
                  disabled={sending || pendingFiles.length >= INSTAGRAM_MEDIA_MAX_PER_POST}
                  onClick={() => fileInputRef.current?.click()}
                  title="Attach image or video"
                >
                  Attach
                </button>
                <ChatMentionComposer
                  rows={2}
                  value={draft}
                  onChange={setDraft}
                  onKeyDown={onComposerKeyDown}
                  roster={mentionRoster}
                  disabled={sending}
                  placeholder={`Message ${headerPrefix}${chatNav.label}`}
                />
                <button
                  type="button"
                  className="esi-beta-lounge__btn is-primary"
                  disabled={sending || (!draft.trim() && pendingFiles.length === 0)}
                  onClick={() => void sendMessage()}
                >
                  Send
                </button>
              </div>
              <p className="esi-beta-slack__composer-hint">
                Enter to send · Shift+Enter for new line · {formatInstagramMediaHint()}
              </p>
            </div>
          </>
        ) : null}

        {view === "book" ? (
          <div className="esi-beta-slack__panel">
            <p className="esi-beta-lounge__hint">
              <Link href={loungeChainInboxHref()}>Back to Lounge Line</Link>
            </p>
            <h1>Book office hours</h1>
            <p className="esi-beta-lounge__hint">
              1:1 with {hostDisplayName("")} pick a slot. Same calendar as intro calls.
            </p>
            {activeBooking ? (
              <div className="esi-beta-lounge__booking-card">
                <p>
                  <strong>Booked:</strong> {formatSlot(activeBooking.starts_at)}
                </p>
                <p className="esi-beta-lounge__hint">
                  <a
                    href={chatExternalLinks("office-hours", "lounge").video_meet_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="esi-chat-alerts__link"
                  >
                    Join video call for this session →
                  </a>
                </p>
              </div>
            ) : (
              <div className="esi-beta-lounge__slot-row">
                {slots.slice(0, 24).map((s) => (
                  <button
                    key={s.startsAt}
                    type="button"
                    className="esi-beta-lounge__slot"
                    disabled={sending}
                    onClick={() => void bookSlot(s.startsAt)}
                  >
                    {formatSlot(s.startsAt)}
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : null}

        {view === "kit" ? (
          <div className="esi-beta-slack__panel">
            <p className="esi-beta-lounge__hint">
              <Link href={loungeChainInboxHref()}>Back to Lounge Line</Link>
            </p>
            <h1>Beta kit</h1>
            <ul className="esi-beta-lounge__kit">
              {KIT_LINKS.map((item) => (
                <li key={item.href}>
                  <Link href={item.href}>
                    <strong>{item.label}</strong>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>
    </div>
  );
}
