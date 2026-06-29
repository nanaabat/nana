"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { TEAM_CHAT_CHANNELS, type TeamChatChannelId } from "@/lib/admin/team-chat-channels";
import { apiErrorMessage, readJsonResponse } from "@/lib/api/read-json-response";
import { ChatAlertsBar } from "@/components/chat/ChatAlertsBar";
import {
  notificationCopy,
  pickMessagesForNotification,
  readBrowserNotifyEnabled,
  showBrowserChatNotification,
} from "@/lib/chat/browser-notifications";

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
};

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
  const [channel, setChannel] = useState<TeamChatChannelId>("general");
  const [messages, setMessages] = useState<FeedMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [setupMessage, setSetupMessage] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [replyThread, setReplyThread] = useState<FeedMessage | null>(null);
  const [sending, setSending] = useState(false);
  const feedRef = useRef<HTMLDivElement>(null);
  const lastTsRef = useRef<string | null>(null);
  const seenIdsRef = useRef<Set<string>>(new Set());

  const activeChannel = TEAM_CHAT_CHANNELS.find((c) => c.id === channel) ?? TEAM_CHAT_CHANNELS[0];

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
        const res = await fetch(`/api/admin/team-chat/feed?${params}`, { credentials: "include" });
        const data = await readJsonResponse(res);
        if (!res.ok) throw new Error(apiErrorMessage(data, "Could not load messages"));
        if (data.setup_required) {
          setSetupMessage(typeof data.setup_message === "string" ? data.setup_message : null);
        } else {
          setSetupMessage(null);
        }
        const incoming = (data.messages as FeedMessage[] | undefined) ?? [];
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
          const channelLabel = activeChannel.label;
          for (const msg of pickMessagesForNotification(incoming, seenIdsRef.current, adminEmail)) {
            const copy = notificationCopy({ ...msg, type: msg.type === "reply" ? "reply" : "thread" }, channelLabel);
            showBrowserChatNotification({
              ...copy,
              tag: `team-${channel}-${msg.id}`,
              href: "/team-chat",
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
    [channel, activeChannel.label, adminEmail]
  );

  useEffect(() => {
    lastTsRef.current = null;
    seenIdsRef.current = new Set();
    void loadFeed();
  }, [channel, loadFeed]);

  useEffect(() => {
    scrollToBottom();
  }, [messages, scrollToBottom]);

  useEffect(() => {
    const timer = setInterval(() => void loadFeed(true), 5000);
    return () => clearInterval(timer);
  }, [loadFeed]);

  async function sendMessage() {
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

  function onComposerKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void sendMessage();
    }
  }

  return (
    <div className="esi-admin__team-chat">
      <div className="esi-beta-slack">
        <aside className="esi-beta-slack__sidebar" aria-label="Team channels">
          <div className="esi-beta-slack__workspace">
            <p className="esi-beta-slack__workspace-name">Esi Team</p>
            <p className="esi-beta-slack__workspace-you">{adminEmail}</p>
          </div>

          <nav className="esi-beta-slack__channels">
            <p className="esi-beta-slack__channels-label">Channels</p>
            {TEAM_CHAT_CHANNELS.map((ch) => (
              <button
                key={ch.id}
                type="button"
                className={`esi-beta-slack__channel${channel === ch.id ? " is-active" : ""}`}
                onClick={() => {
                  setChannel(ch.id);
                  setReplyThread(null);
                }}
              >
                <span className="esi-beta-slack__hash">#</span>
                {ch.label}
              </button>
            ))}
          </nav>
        </aside>

        <div className="esi-beta-slack__main">
          <header className="esi-beta-slack__header">
            <span className="esi-beta-slack__hash">#</span>
            <div>
              <h1>{activeChannel.label}</h1>
              <p>{activeChannel.description}</p>
            </div>
          </header>

          <ChatAlertsBar channelLabel={activeChannel.label} context="team" />

          {error ? <p className="esi-beta-lounge__error esi-beta-slack__error">{error}</p> : null}
          {setupMessage ? (
            <p className="esi-beta-lounge__error esi-beta-slack__error esi-beta-slack__setup">{setupMessage}</p>
          ) : null}

          <div className="esi-beta-slack__feed" ref={feedRef}>
            {loading && !messages.length ? (
              <p className="esi-beta-lounge__empty">Loading messages…</p>
            ) : !messages.length ? (
              <p className="esi-beta-lounge__empty">
                No messages yet — internal team chat only. Shift+Enter for a new line.
              </p>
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
                    </header>
                    <p className="esi-beta-slack__msg-text">{msg.body}</p>
                    {msg.type === "message" ? (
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
                Replying in thread · {replyThread.body.slice(0, 60)}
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
                placeholder={`Message #${activeChannel.label}`}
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
        </div>
      </div>
    </div>
  );
}
