"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  TEAM_CHAT_CHANNELS,
  dmFeedKey,
  type TeamChatFeedKey,
} from "@/lib/admin/team-chat-channels";
import { apiErrorMessage, readJsonResponse } from "@/lib/api/read-json-response";
import { ChatAlertsBar } from "@/components/chat/ChatAlertsBar";
import { ChatMentionComposer } from "@/components/chat/ChatMentionComposer";
import { ChatMessageText } from "@/components/chat/ChatMessageText";
import { ChatUnreadBadge } from "@/components/chat/ChatUnreadBadge";
import {
  notificationCopy,
  pickMessagesForNotification,
  readBrowserNotifyEnabled,
  showBrowserChatNotification,
} from "@/lib/chat/browser-notifications";
import { listDraftKeys, readDraft, writeDraft } from "@/lib/chat/team-chat-drafts";

type FeedMessage = {
  id: string;
  type: "message" | "reply";
  thread_id: string;
  author_email?: string;
  author_name: string;
  author_initial: string;
  body: string;
  created_at: string;
  reply_count?: number;
  pinned?: boolean;
};

type InboxItem = {
  id: string;
  channel: string;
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
  peer_email: string;
  peer_name: string;
  last_preview: string | null;
};

type CustomChannel = {
  slug: string;
  label: string;
  description: string;
  feed_key: string;
};

type RosterMember = { email: string; name: string };

type Nav =
  | { kind: "inbox" }
  | { kind: "mentions" }
  | { kind: "drafts" }
  | { kind: "feed"; key: TeamChatFeedKey; label: string; description: string };

type Props = {
  adminEmail: string;
};

function formatTime(iso: string) {
  const d = new Date(iso);
  const now = new Date();
  const sameDay = d.toDateString() === now.toDateString();
  if (sameDay) {
    return d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  }
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

export function AdminTeamChat({ adminEmail }: Props) {
  const [nav, setNav] = useState<Nav>({
    kind: "feed",
    key: "general",
    label: "general",
    description: TEAM_CHAT_CHANNELS[0].description,
  });
  const [messages, setMessages] = useState<FeedMessage[]>([]);
  const [pinned, setPinned] = useState<FeedMessage[]>([]);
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
  const [roster, setRoster] = useState<RosterMember[]>([]);
  const [customChannels, setCustomChannels] = useState<CustomChannel[]>([]);
  const [creatingChannel, setCreatingChannel] = useState(false);
  const [drafts, setDrafts] = useState<{ feedKey: string; preview: string }[]>([]);
  const [showNewDm, setShowNewDm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [setupMessage, setSetupMessage] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [replyThread, setReplyThread] = useState<FeedMessage | null>(null);
  const [sending, setSending] = useState(false);
  const feedRef = useRef<HTMLDivElement>(null);
  const lastTsRef = useRef<string | null>(null);
  const seenIdsRef = useRef<Set<string>>(new Set());

  const feedKey = nav.kind === "feed" ? nav.key : null;
  const mentionRoster = useMemo(
    () => roster.map((m) => ({ email: m.email, name: m.name })),
    [roster]
  );

  const markFeedRead = useCallback(async (key: string) => {
    try {
      await fetch("/api/admin/team-chat/read", {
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
      const [inboxRes, dmRes, rosterRes, channelsRes, unreadRes, mentionsRes] = await Promise.all([
        fetch("/api/admin/team-chat/inbox", { credentials: "include" }),
        fetch("/api/admin/team-chat/dms", { credentials: "include" }),
        fetch("/api/admin/team-chat/roster", { credentials: "include" }),
        fetch("/api/admin/team-chat/channels", { credentials: "include" }),
        fetch("/api/admin/team-chat/unread", { credentials: "include" }),
        fetch("/api/admin/team-chat/mentions", { credentials: "include" }),
      ]);
      const inboxData = await readJsonResponse(inboxRes);
      const dmData = await readJsonResponse(dmRes);
      const rosterData = await readJsonResponse(rosterRes);
      const channelsData = await readJsonResponse(channelsRes);
      const unreadData = await readJsonResponse(unreadRes);
      const mentionsData = await readJsonResponse(mentionsRes);
      if (inboxRes.ok) setInbox((inboxData.items as InboxItem[]) ?? []);
      if (dmRes.ok) setDmThreads((dmData.threads as DmThread[]) ?? []);
      if (rosterRes.ok) setRoster((rosterData.roster as RosterMember[]) ?? []);
      if (channelsRes.ok) setCustomChannels((channelsData.channels as CustomChannel[]) ?? []);
      if (unreadRes.ok && unreadData.unread) setUnread(unreadData.unread as UnreadSummary);
      if (mentionsRes.ok) setMentions((mentionsData.items as MentionItem[]) ?? []);
      setDrafts(listDraftKeys());
    } catch {
      /* optional meta */
    }
  }, []);

  const loadFeed = useCallback(
    async (silent = false) => {
      if (nav.kind !== "feed" || !feedKey) return;
      if (!silent) setLoading(true);
      try {
        const params = new URLSearchParams({ channel: feedKey });
        if (silent && lastTsRef.current) params.set("since", lastTsRef.current);
        const res = await fetch(`/api/admin/team-chat/feed?${params}`, { credentials: "include" });
        const data = await readJsonResponse(res);
        if (!res.ok) throw new Error(apiErrorMessage(data, "Could not load messages"));
        if (data.setup_required) {
          setSetupMessage(typeof data.setup_message === "string" ? data.setup_message : null);
        } else {
          setSetupMessage(null);
        }
        const incoming = (data.messages as FeedMessage[] | undefined) ?? [];
        setPinned((data.pinned as FeedMessage[] | undefined) ?? []);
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
          for (const msg of pickMessagesForNotification(incoming, seenIdsRef.current, adminEmail)) {
            const copy = notificationCopy(
              { ...msg, type: msg.type === "reply" ? "reply" : "thread" },
              nav.label
            );
            showBrowserChatNotification({
              ...copy,
              tag: `team-${feedKey}-${msg.id}`,
              href: "/explore/line?surface=inbox&folder=team",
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
    [nav, feedKey, adminEmail]
  );

  useEffect(() => {
    void refreshMeta();
  }, [refreshMeta]);

  useEffect(() => {
    if (nav.kind !== "feed" || !feedKey) return;
    lastTsRef.current = null;
    seenIdsRef.current = new Set();
    setReplyThread(null);
    setDraft(readDraft(feedKey));
    void loadFeed();
  }, [nav, feedKey, loadFeed]);

  useEffect(() => {
    if (nav.kind !== "feed") return;
    scrollToBottom();
  }, [messages, nav.kind, scrollToBottom]);

  useEffect(() => {
    const timer = setInterval(() => {
      void refreshMeta();
      if (nav.kind === "feed") void loadFeed(true);
    }, 5000);
    return () => clearInterval(timer);
  }, [nav.kind, loadFeed, refreshMeta]);

  useEffect(() => {
    if (nav.kind === "inbox") {
      void markFeedRead("__inbox__").then(() => refreshMeta());
    } else if (nav.kind === "mentions") {
      void markFeedRead("__mentions__").then(() => refreshMeta());
    } else if (nav.kind === "feed" && feedKey) {
      void markFeedRead(feedKey).then(() => refreshMeta());
    }
  }, [nav.kind, feedKey, markFeedRead, refreshMeta]);

  useEffect(() => {
    if (nav.kind !== "feed" || !feedKey) return;
    writeDraft(feedKey, draft);
    setDrafts(listDraftKeys());
  }, [draft, feedKey, nav.kind]);

  function openChannel(id: TeamChatFeedKey, label: string, description: string) {
    setNav({ kind: "feed", key: id, label, description });
    setShowNewDm(false);
    setMobileNavOpen(false);
  }

  function openMentionItem(item: MentionItem) {
    const label = item.channel_label.replace(/^[@#]/, "");
    openChannel(item.feed_key as TeamChatFeedKey, label, "Mention");
  }

  async function createChannel() {
    const label = window.prompt("Channel name");
    if (!label?.trim()) return;
    setCreatingChannel(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/team-chat/channels", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ label: label.trim() }),
      });
      const data = await readJsonResponse(res);
      if (!res.ok) throw new Error(apiErrorMessage(data, "Could not create channel"));
      const ch = data.channel as CustomChannel;
      setCustomChannels((prev) => [...prev, ch]);
      openChannel(ch.feed_key as TeamChatFeedKey, ch.label, ch.description || "Custom channel");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Create channel failed");
    } finally {
      setCreatingChannel(false);
    }
  }

  async function startDm(peerEmail: string, peerName: string) {
    setSending(true);
    try {
      const res = await fetch("/api/admin/team-chat/dms", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ peer_email: peerEmail }),
      });
      const data = await readJsonResponse(res);
      if (!res.ok) throw new Error(apiErrorMessage(data, "Could not start DM"));
      const thread = data.thread as { id: string; feed_key: string };
      openChannel(thread.feed_key as TeamChatFeedKey, peerName, `Private message with ${peerName}`);
      setShowNewDm(false);
      await refreshMeta();
    } catch (e) {
      setError(e instanceof Error ? e.message : "DM failed");
    } finally {
      setSending(false);
    }
  }

  async function sendMessage() {
    if (nav.kind !== "feed" || !feedKey) return;
    const text = draft.trim();
    if (!text || sending) return;
    setSending(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/team-chat/messages", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          channel: feedKey,
          message: text,
          thread_id: replyThread?.thread_id,
        }),
      });
      const data = await readJsonResponse(res);
      if (!res.ok) throw new Error(apiErrorMessage(data, "Send failed"));
      setDraft("");
      writeDraft(feedKey, "");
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

  async function togglePin(msg: FeedMessage) {
    if (nav.kind !== "feed" || !feedKey || msg.type !== "message") return;
    try {
      const res = await fetch("/api/admin/team-chat/pins", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          channel: feedKey,
          message_id: msg.id,
          pin: !msg.pinned,
        }),
      });
      if (!res.ok) {
        const data = await readJsonResponse(res);
        throw new Error(apiErrorMessage(data, "Pin failed"));
      }
      await loadFeed();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Pin failed");
    }
  }

  function onComposerKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void sendMessage();
    }
  }

  function openInboxItem(item: InboxItem) {
    const label = item.channel_label.replace(/^#/, "");
    openChannel(
      item.channel as TeamChatFeedKey,
      label,
      item.channel.startsWith("dm:") ? "Direct message" : "Team channel"
    );
  }

  function openDraftItem(feedKey: string) {
    if (feedKey.startsWith("dm:")) {
      const thread = dmThreads.find((t) => dmFeedKey(t.id) === feedKey);
      openChannel(feedKey as TeamChatFeedKey, thread?.peer_name ?? "DM", "Draft");
      return;
    }
    const ch = TEAM_CHAT_CHANNELS.find((c) => c.id === feedKey);
    if (ch) {
      openChannel(feedKey as TeamChatFeedKey, ch.label, ch.description);
      return;
    }
    const custom = customChannels.find((c) => c.feed_key === feedKey);
    openChannel(feedKey as TeamChatFeedKey, custom?.label ?? feedKey, custom?.description ?? "");
  }

  const headerPrefix = nav.kind === "feed" && nav.key.startsWith("dm:") ? "@" : "#";

  return (
    <div className="esi-admin__team-chat">
      <div className={`esi-beta-slack${mobileNavOpen ? " is-mobile-nav-open" : ""}`}>
        <aside className="esi-beta-slack__sidebar" aria-label="Team chat">
          <div className="esi-beta-slack__workspace">
            <p className="esi-beta-slack__workspace-name">Esi Team</p>
            <p className="esi-beta-slack__workspace-you">{adminEmail}</p>
            <p className="esi-beta-slack__workspace-you">
              <a href="/explore/line?surface=inbox&folder=team">Open as Team Line</a>
            </p>
          </div>

          <nav className="esi-beta-slack__channels">
            <p className="esi-beta-slack__channels-label">You</p>
            <button
              type="button"
              className={`esi-beta-slack__channel${nav.kind === "inbox" ? " is-active" : ""}`}
              onClick={() => {
                setNav({ kind: "inbox" });
                setMobileNavOpen(false);
              }}
            >
              📥 Inbox
              <ChatUnreadBadge count={unread.inbox_unread} />
            </button>
            <button
              type="button"
              className={`esi-beta-slack__channel${nav.kind === "mentions" ? " is-active" : ""}`}
              onClick={() => {
                setNav({ kind: "mentions" });
                setMobileNavOpen(false);
              }}
            >
              @ Mentions
              <ChatUnreadBadge count={unread.mentions_unread} />
            </button>
            <button
              type="button"
              className={`esi-beta-slack__channel${nav.kind === "drafts" ? " is-active" : ""}`}
              onClick={() => {
                setDrafts(listDraftKeys());
                setNav({ kind: "drafts" });
                setMobileNavOpen(false);
              }}
            >
              📝 Drafts{drafts.length ? ` (${drafts.length})` : ""}
            </button>
          </nav>

          <nav className="esi-beta-slack__channels">
            <p className="esi-beta-slack__channels-label">Channels</p>
            {TEAM_CHAT_CHANNELS.map((ch) => (
              <button
                key={ch.id}
                type="button"
                className={`esi-beta-slack__channel${nav.kind === "feed" && nav.key === ch.id ? " is-active" : ""}`}
                onClick={() => openChannel(ch.id, ch.label, ch.description)}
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
                className={`esi-beta-slack__channel${nav.kind === "feed" && nav.key === ch.feed_key ? " is-active" : ""}`}
                onClick={() => openChannel(ch.feed_key as TeamChatFeedKey, ch.label, ch.description)}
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
              onClick={() => setShowNewDm((v) => !v)}
            >
              ＋ Message teammate
            </button>
            {showNewDm
              ? roster.map((m) => (
                  <button
                    key={m.email}
                    type="button"
                    className="esi-beta-slack__channel esi-beta-slack__channel--indent"
                    disabled={sending}
                    onClick={() => void startDm(m.email, m.name)}
                  >
                    @{m.name}
                  </button>
                ))
              : null}
            {dmThreads.map((dm) => (
              <button
                key={dm.id}
                type="button"
                className={`esi-beta-slack__channel${nav.kind === "feed" && nav.key === dmFeedKey(dm.id) ? " is-active" : ""}`}
                onClick={() =>
                  openChannel(dmFeedKey(dm.id), dm.peer_name, `Private with ${dm.peer_name}`)
                }
              >
                @{dm.peer_name}
                <ChatUnreadBadge count={unread.by_feed[dmFeedKey(dm.id)]} />
              </button>
            ))}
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

          {nav.kind === "mentions" ? (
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

          {nav.kind === "inbox" ? (
            <div className="esi-beta-slack__panel esi-team-chat__panel">
              <h1>Inbox</h1>
              <p className="esi-beta-lounge__hint">
                Replies to your posts, team DMs, and threads you joined.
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

          {nav.kind === "drafts" ? (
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
                          {d.feedKey.startsWith("dm:")
                            ? "Direct message"
                            : d.feedKey.startsWith("custom:")
                              ? `#${customChannels.find((c) => c.feed_key === d.feedKey)?.label ?? d.feedKey.slice(7)}`
                              : `#${d.feedKey}`}
                        </strong>
                        <span className="esi-team-chat__inbox-preview">{d.preview}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ) : null}

          {nav.kind === "feed" ? (
            <>
              <header className="esi-beta-slack__header">
                <span className="esi-beta-slack__hash">{headerPrefix}</span>
                <div>
                  <h1>{nav.label}</h1>
                  <p>{nav.description}</p>
                </div>
              </header>

              <ChatAlertsBar channelLabel={nav.label} context="team" />

              {error ? <p className="esi-beta-lounge__error esi-beta-slack__error">{error}</p> : null}
              {setupMessage ? (
                <p className="esi-beta-lounge__error esi-beta-slack__error esi-beta-slack__setup">{setupMessage}</p>
              ) : null}

              {pinned.length ? (
                <div className="esi-team-chat__pinned">
                  <p className="esi-team-chat__pinned-label">📌 Pinned</p>
                  {pinned.map((p) => (
                    <p key={p.id} className="esi-team-chat__pinned-item">
                      <strong>{p.author_name}:</strong> {p.body.slice(0, 100)}
                    </p>
                  ))}
                </div>
              ) : null}

              <div className="esi-beta-slack__feed" ref={feedRef}>
                {loading && !messages.length ? (
                  <p className="esi-beta-lounge__empty">Loading messages…</p>
                ) : !messages.length ? (
                  <p className="esi-beta-lounge__empty">No messages yet say hi to the team.</p>
                ) : (
                  messages.map((msg) => (
                    <article
                      key={msg.id}
                      className={`esi-beta-slack__msg is-staff${msg.type === "reply" ? " is-reply" : ""}`}
                    >
                      <div className="esi-beta-slack__avatar" aria-hidden>
                        {msg.author_initial}
                      </div>
                      <div className="esi-beta-slack__msg-body">
                        <header className="esi-beta-slack__msg-head">
                          <strong>{msg.author_name}</strong>
                          <span className="esi-beta-slack__badge">Team</span>
                          <time dateTime={msg.created_at}>{formatTime(msg.created_at)}</time>
                          {msg.pinned ? <span className="esi-beta-slack__resolved">pinned</span> : null}
                        </header>
                        <ChatMessageText body={msg.body} roster={mentionRoster} />
                        <div className="esi-team-chat__msg-actions">
                          {msg.type === "message" ? (
                            <button
                              type="button"
                              className="esi-beta-slack__thread-btn"
                              onClick={() => setReplyThread(msg)}
                            >
                              {msg.reply_count ? `${msg.reply_count} replies` : "Reply in thread"}
                            </button>
                          ) : null}
                          {msg.type === "message" ? (
                            <button
                              type="button"
                              className="esi-beta-slack__thread-btn"
                              onClick={() => void togglePin(msg)}
                            >
                              {msg.pinned ? "Unpin" : "Pin"}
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
                    Replying in thread · {replyThread.body.slice(0, 60)}
                    <button type="button" onClick={() => setReplyThread(null)}>
                      Cancel
                    </button>
                  </div>
                ) : null}
                <div className="esi-beta-slack__composer">
                  <ChatMentionComposer
                    rows={2}
                    value={draft}
                    onChange={setDraft}
                    onKeyDown={onComposerKeyDown}
                    roster={mentionRoster}
                    disabled={sending}
                    placeholder={`Message ${headerPrefix}${nav.label}`}
                  />
                  <button
                    type="button"
                    className="esi-beta-lounge__btn is-primary"
                    disabled={sending || !draft.trim()}
                    onClick={() => void sendMessage()}
                  >
                    Send
                  </button>
                </div>
                <p className="esi-beta-slack__composer-hint">
                  Enter to send · Shift+Enter for new line · Type @ to mention · Drafts save automatically
                </p>
              </div>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
