"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  isBrowserNotificationSupported,
  readBrowserNotifyEnabled,
  requestBrowserNotificationPermission,
  showBrowserChatNotification,
  writeBrowserNotifyEnabled,
} from "@/lib/chat/browser-notifications";
import { ii1WelcomeHref } from "@/lib/ii1/welcome-href";

type Thread = {
  id: string;
  peerHandle: string;
  peerDisplayName: string;
  peerAvatarUrl?: string;
  lastBody?: string;
  lastAt?: string;
  updatedAt: string;
};

type Message = {
  id: string;
  senderId: string;
  body: string;
  createdAt: string;
};

type Props = {
  /** When messaging someone else (not via Messages tab), open/create a thread with this handle. */
  peerHandle?: string;
  /** Profile handle for owner-scoped inbox API (Messages tab). */
  profileHandle?: string;
  isOwner: boolean;
  viewerSignedIn: boolean;
};

export function Ii1ProfileMessages({
  peerHandle,
  profileHandle,
  isOwner,
  viewerSignedIn,
}: Props) {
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
  const seenMessageIds = useRef<Set<string>>(new Set());
  const activeIdRef = useRef<string | null>(null);
  const viewerIdRef = useRef<string | null>(null);
  const threadsRef = useRef<Thread[]>([]);
  /** Avoid re-POSTing /api/messages when callback identities churn. */
  const peerBootstrappedRef = useRef<string | null>(null);

  useEffect(() => {
    activeIdRef.current = activeId;
  }, [activeId]);
  useEffect(() => {
    viewerIdRef.current = viewerId;
  }, [viewerId]);
  useEffect(() => {
    threadsRef.current = threads;
  }, [threads]);
  useEffect(() => {
    setBrowserNotifyOn(readBrowserNotifyEnabled());
  }, []);

  const filteredThreads = useMemo(() => {
    const q = threadQuery.trim().toLowerCase();
    if (!q) return threads;
    return threads.filter((t) => {
      const hay = `${t.peerHandle} ${t.peerDisplayName} ${t.lastBody ?? ""}`.toLowerCase();
      return hay.includes(q);
    });
  }, [threads, threadQuery]);

  const loadThreads = useCallback(async () => {
    if (!viewerSignedIn) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const inboxUrl =
        isOwner && profileHandle
          ? `/api/social/${encodeURIComponent(profileHandle)}/messages`
          : "/api/messages";
      const res = await fetch(inboxUrl, { credentials: "include", cache: "no-store" });
      if (res.status === 401) {
        setStatus("Sign in to use messages");
        setLoading(false);
        return;
      }
      if (res.status === 403) {
        setStatus("Messages are private to the profile owner");
        setLoading(false);
        return;
      }
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.message || "Could not load inbox");
      setThreads((data.threads as Thread[]) ?? []);
    } catch (e) {
      setStatus(e instanceof Error ? e.message : "Could not load inbox");
    } finally {
      setLoading(false);
    }
  }, [viewerSignedIn, isOwner, profileHandle]);

  const openThread = useCallback(
    async (threadId: string, opts?: { silent?: boolean }) => {
      if (!opts?.silent) {
        setActiveId(threadId);
        setStatus(null);
      }
      try {
        const res = await fetch(`/api/messages/${threadId}`, {
          credentials: "include",
          cache: "no-store",
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data?.message || "Could not open thread");
        const nextMessages = (data.messages as Message[]) ?? [];
        const nextViewer = typeof data.viewerId === "string" ? data.viewerId : null;
        if (!opts?.silent) {
          setMessages(nextMessages);
          setViewerId(nextViewer);
          for (const m of nextMessages) seenMessageIds.current.add(m.id);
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
              title: `New message from @${peer}`,
              body: "Open Messages to read it.",
              tag: `esi-dm-${m.id}`,
              href: "/explore/profile?messages=1",
            });
          }
        }
        if (activeIdRef.current === threadId) {
          setMessages(nextMessages);
          if (nextViewer) setViewerId(nextViewer);
        }
      } catch (e) {
        if (!opts?.silent) {
          setStatus(e instanceof Error ? e.message : "Could not open thread");
        }
      }
    },
    [peerHandle],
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
          next: `/u/${peerHandle}`,
        });
        return;
      }
      if (!res.ok) throw new Error(data?.message || "Could not start chat");
      await loadThreads();
      if (typeof data.threadId === "string") await openThread(data.threadId);
    } catch (e) {
      setStatus(e instanceof Error ? e.message : "Could not start chat");
    }
  }, [peerHandle, viewerSignedIn, loadThreads, openThread]);

  useEffect(() => {
    void loadThreads();
  }, [loadThreads]);

  useEffect(() => {
    if (isOwner || !peerHandle || !viewerSignedIn) return;
    if (peerBootstrappedRef.current === peerHandle) return;
    peerBootstrappedRef.current = peerHandle;
    void startWithPeer();
  }, [isOwner, peerHandle, viewerSignedIn, startWithPeer]);

  // Light in-session poll for browser notifications (not Web Push).
  useEffect(() => {
    if (!viewerSignedIn || !activeId) return;
    const id = window.setInterval(() => {
      void openThread(activeId, { silent: true });
    }, 20000);
    return () => window.clearInterval(id);
  }, [viewerSignedIn, activeId, openThread]);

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

  async function send() {
    if (!activeId || !draft.trim() || sending) return;
    setSending(true);
    setStatus(null);
    try {
      const res = await fetch(`/api/messages/${activeId}`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: draft }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.message || "Could not send");
      setDraft("");
      if (data.message) {
        const msg = data.message as Message;
        seenMessageIds.current.add(msg.id);
        setMessages((prev) => [...prev, msg]);
      } else {
        await openThread(activeId);
      }
      await loadThreads();
    } catch (e) {
      setStatus(e instanceof Error ? e.message : "Could not send");
    } finally {
      setSending(false);
    }
  }

  if (!viewerSignedIn) {
    const next = peerHandle ? `/u/${encodeURIComponent(peerHandle)}` : "/explore/profile";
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

  return (
    <div className="ii1-msgs" aria-label="Messages">
      <div className="ii1-msgs__layout">
        <aside className="ii1-msgs__inbox" aria-label="Inbox">
          <header className="ii1-msgs__inbox-head">
            <h3>{isOwner ? "Inbox" : "Conversation"}</h3>
            {!isOwner && peerHandle ? (
              <button type="button" className="ii1-msgs__refresh" onClick={() => void startWithPeer()}>
                Refresh
              </button>
            ) : (
              <button type="button" className="ii1-msgs__refresh" onClick={() => void loadThreads()}>
                Refresh
              </button>
            )}
          </header>
          {isOwner ? (
            <label className="ii1-msgs__search">
              <span className="sr-only">Search messages</span>
              <input
                type="search"
                className="ii1-msgs__search-input"
                placeholder="Search messages…"
                value={threadQuery}
                onChange={(e) => setThreadQuery(e.target.value)}
                aria-label="Search messages"
              />
            </label>
          ) : null}
          {isBrowserNotificationSupported() ? (
            <button type="button" className="ii1-msgs__notify" onClick={() => void toggleBrowserNotify()}>
              {browserNotifyOn ? "Browser alerts on" : "Enable browser alerts"}
            </button>
          ) : null}
          {loading && threads.length === 0 ? <p className="ii1-msgs__hint">Loading…</p> : null}
          {!loading && threads.length === 0 ? (
            <p className="ii1-msgs__hint">
              {isOwner
                ? "No conversations yet. Follow someone, then lean in to Talk."
                : "Starting conversation…"}
            </p>
          ) : null}
          {!loading && threads.length > 0 && filteredThreads.length === 0 ? (
            <p className="ii1-msgs__hint">No matches.</p>
          ) : null}
          <ul className="ii1-msgs__thread-list">
            {filteredThreads.map((t) => (
              <li key={t.id}>
                <button
                  type="button"
                  className={`ii1-msgs__thread${activeId === t.id ? " is-active" : ""}`}
                  onClick={() => void openThread(t.id)}
                >
                  <span className="ii1-msgs__peer">@{t.peerHandle}</span>
                  <span className="ii1-msgs__preview">{t.lastBody || "Say hello"}</span>
                </button>
              </li>
            ))}
          </ul>
        </aside>

        <section className="ii1-msgs__pane" aria-label="Thread">
          {!activeId ? (
            <p className="ii1-msgs__hint">Select a conversation</p>
          ) : (
            <>
              <div className="ii1-msgs__log" role="log">
                {messages.map((m) => (
                  <div
                    key={m.id}
                    className={`ii1-msgs__bubble${m.senderId === viewerId ? " is-mine" : ""}`}
                  >
                    <p>{m.body}</p>
                    <time dateTime={m.createdAt}>
                      {new Date(m.createdAt).toLocaleString(undefined, {
                        month: "short",
                        day: "numeric",
                        hour: "numeric",
                        minute: "2-digit",
                      })}
                    </time>
                  </div>
                ))}
              </div>
              <form
                className="ii1-msgs__compose"
                onSubmit={(e) => {
                  e.preventDefault();
                  void send();
                }}
              >
                <input
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder="Write a message"
                  maxLength={4000}
                  aria-label="Message"
                />
                <button type="submit" disabled={sending || !draft.trim()}>
                  {sending ? "…" : "Send"}
                </button>
              </form>
            </>
          )}
        </section>
      </div>
      {status ? <p className="ii1-profile__status">{status}</p> : null}
    </div>
  );
}
