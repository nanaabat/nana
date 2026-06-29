"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { BETA_LOUNGE_CHANNELS } from "@/lib/beta/lounge-channels";
import type { BetaLoungeKind } from "@/lib/beta/lounge-kinds";
import { hostDisplayName } from "@/lib/scheduling/beta-intro-config";
import { apiErrorMessage, readJsonResponse } from "@/lib/api/read-json-response";
import { ChatAlertsBar } from "@/components/chat/ChatAlertsBar";
import { chatExternalLinks } from "@/lib/chat/external-links";
import {
  notificationCopy,
  pickMessagesForNotification,
  readBrowserNotifyEnabled,
  showBrowserChatNotification,
} from "@/lib/chat/browser-notifications";

type FeedMessage = {
  id: string;
  type: "thread" | "reply";
  thread_id: string;
  author_email?: string;
  author_name: string;
  author_initial: string;
  body: string;
  is_staff: boolean;
  created_at: string;
  reply_count?: number;
  thread_title?: string;
  status?: "open" | "resolved";
};

type SideView = "chat" | "book" | "kit";

type Slot = { startsAt: string; hostName: string };

type Props = {
  userEmail: string;
  isStaff: boolean;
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
  { href: "/billing", label: "Plan" },
  { href: "/download/desktop", label: "Desktop" },
  { href: "/changelog", label: "Changelog" },
] as const;

export function BetaLoungeClient({ userEmail, isStaff }: Props) {
  const [view, setView] = useState<SideView>("chat");
  const [channel, setChannel] = useState<BetaLoungeKind>("general");
  const [messages, setMessages] = useState<FeedMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [replyThread, setReplyThread] = useState<FeedMessage | null>(null);
  const [sending, setSending] = useState(false);
  const [slots, setSlots] = useState<Slot[]>([]);
  const [activeBooking, setActiveBooking] = useState<{ id: string; starts_at: string } | null>(null);
  const [setupMessage, setSetupMessage] = useState<string | null>(null);
  const feedRef = useRef<HTMLDivElement>(null);
  const lastTsRef = useRef<string | null>(null);
  const seenIdsRef = useRef<Set<string>>(new Set());

  const channels = BETA_LOUNGE_CHANNELS.filter((c) => !c.staffOnly || isStaff);
  const activeChannel = channels.find((c) => c.id === channel) ?? channels[0];

  const scrollToBottom = useCallback(() => {
    const el = feedRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, []);

  const loadFeed = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      try {
        const params = new URLSearchParams({ channel });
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
          const channelLabel = activeChannel?.label ?? channel;
          for (const msg of pickMessagesForNotification(incoming, seenIdsRef.current, userEmail)) {
            const copy = notificationCopy(msg, channelLabel);
            showBrowserChatNotification({
              ...copy,
              tag: `lounge-${channel}-${msg.id}`,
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
    [channel, activeChannel?.label, userEmail]
  );

  useEffect(() => {
    if (view !== "chat") return;
    lastTsRef.current = null;
    seenIdsRef.current = new Set();
    void loadFeed();
  }, [channel, view, loadFeed]);

  useEffect(() => {
    if (view !== "chat") return;
    scrollToBottom();
  }, [messages, view, scrollToBottom]);

  useEffect(() => {
    if (view !== "chat") return;
    const timer = setInterval(() => void loadFeed(true), 6000);
    return () => clearInterval(timer);
  }, [view, loadFeed]);

  useEffect(() => {
    if (view !== "book") return;
    void fetch("/api/beta/intro-slots")
      .then((r) => r.json())
      .then((d) => setSlots(d.slots ?? []));
    void fetch("/api/beta/lounge/status", { credentials: "include" })
      .then((r) => r.json())
      .then((d) => setActiveBooking(d.bookings?.[0] ?? null));
  }, [view]);

  async function sendMessage() {
    const text = draft.trim();
    if (!text || sending) return;
    setSending(true);
    setError(null);
    try {
      const res = await fetch("/api/beta/lounge/messages", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          channel,
          message: text,
          thread_id: replyThread?.thread_id,
        }),
      });
      const data = await readJsonResponse(res);
      if (!res.ok) throw new Error(apiErrorMessage(data, "Send failed"));
      setDraft("");
      setReplyThread(null);
      lastTsRef.current = null;
      await loadFeed();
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

  return (
    <div className="esi-beta-slack">
      <aside className="esi-beta-slack__sidebar" aria-label="Channels">
        <div className="esi-beta-slack__workspace">
          <p className="esi-beta-slack__workspace-name">Esi Beta</p>
          <p className="esi-beta-slack__workspace-you">{userEmail}</p>
        </div>

        <nav className="esi-beta-slack__channels">
          <p className="esi-beta-slack__channels-label">Channels</p>
          {channels.map((ch) => (
            <button
              key={ch.id}
              type="button"
              className={`esi-beta-slack__channel${view === "chat" && channel === ch.id ? " is-active" : ""}`}
              onClick={() => {
                setView("chat");
                setChannel(ch.id as BetaLoungeKind);
                setReplyThread(null);
              }}
            >
              <span className="esi-beta-slack__hash">#</span>
              {ch.label}
            </button>
          ))}
        </nav>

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
          {isStaff ? (
            <Link href="/team-chat" className="esi-beta-slack__channel esi-beta-slack__channel-link">
              💬 Team chat
            </Link>
          ) : null}
        </nav>
      </aside>

      <div className="esi-beta-slack__main">
        {view === "chat" ? (
          <>
            <header className="esi-beta-slack__header">
              <span className="esi-beta-slack__hash">#</span>
              <div>
                <h1>{activeChannel?.label ?? channel}</h1>
                <p>{activeChannel?.description}</p>
              </div>
            </header>

            <ChatAlertsBar channelLabel={activeChannel?.label ?? channel} context="lounge" />

            {error ? <p className="esi-beta-lounge__error esi-beta-slack__error">{error}</p> : null}
            {setupMessage ? (
              <p className="esi-beta-lounge__error esi-beta-slack__error esi-beta-slack__setup">{setupMessage}</p>
            ) : null}

            <div className="esi-beta-slack__feed" ref={feedRef}>
              {loading && !messages.length ? (
                <p className="esi-beta-lounge__empty">Loading messages…</p>
              ) : !messages.length ? (
                <p className="esi-beta-lounge__empty">
                  No messages yet — say hi or ask for help. Shift+Enter for a new line.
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
                      <p className="esi-beta-slack__msg-text">{msg.body}</p>
                      {msg.type === "thread" ? (
                        <button
                          type="button"
                          className="esi-beta-slack__thread-btn"
                          onClick={() => setReplyThread(msg)}
                        >
                          {msg.reply_count ? `${msg.reply_count} replies` : "Reply in thread"}
                        </button>
                      ) : null}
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
              <div className="esi-beta-slack__composer">
                <textarea
                  rows={2}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={onComposerKeyDown}
                  placeholder={`Message #${activeChannel?.label ?? channel}`}
                  disabled={sending}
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
              <p className="esi-beta-slack__composer-hint">Enter to send · Shift+Enter for new line</p>
            </div>
          </>
        ) : null}

        {view === "book" ? (
          <div className="esi-beta-slack__panel">
            <h1>Book office hours</h1>
            <p className="esi-beta-lounge__hint">
              1:1 with {hostDisplayName("")} — pick a slot. Same calendar as intro calls.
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
