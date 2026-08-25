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
import { ii1WelcomeHref } from "@/lib/ii1/welcome-href";
import { sanitizeAvatarUrl } from "@/lib/profile/avatar-url";
import { dmThreadPreviewLabel, parseDmPostShare } from "@/lib/social/dm-post-link";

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

type ComposePeer = {
  handle: string;
  displayName: string;
  avatarUrl?: string | null;
};

type Props = {
  /** When messaging someone else (not via Messages tab), open/create a thread with this handle. */
  peerHandle?: string;
  /** Profile handle for owner-scoped inbox API (Messages tab). */
  profileHandle?: string;
  isOwner: boolean;
  viewerSignedIn: boolean;
  /** Full-page /explore/messages layout with integrated header. */
  layout?: "default" | "sheet";
};

const READ_STORAGE_KEY = "ii1-msgs-read-v1";

function readMapFromStorage(): Map<string, string> {
  if (typeof window === "undefined") return new Map();
  try {
    const raw = sessionStorage.getItem(READ_STORAGE_KEY);
    if (!raw) return new Map();
    const parsed = JSON.parse(raw) as Record<string, string>;
    return new Map(Object.entries(parsed));
  } catch {
    return new Map();
  }
}

function writeMapToStorage(map: Map<string, string>) {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.setItem(READ_STORAGE_KEY, JSON.stringify(Object.fromEntries(map)));
  } catch {
    /* ignore quota */
  }
}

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

function MessageBubble({
  message,
  viewerId,
}: {
  message: Message;
  viewerId: string | null;
}) {
  const share = useMemo(() => parseDmPostShare(message.body), [message.body]);
  const mine = message.senderId === viewerId;

  return (
    <div className={`ii1-msgs__bubble${mine ? " is-mine" : ""}`}>
      {share ? (
        <Ii1DmPostPreview share={share} />
      ) : (
        <p className="ii1-msgs__bubble-text">{message.body}</p>
      )}
      <time dateTime={message.createdAt}>
        {new Date(message.createdAt).toLocaleString(undefined, {
          month: "short",
          day: "numeric",
          hour: "numeric",
          minute: "2-digit",
        })}
      </time>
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
  profileHandle,
  isOwner,
  viewerSignedIn,
  layout = "default",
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
  const [composeQuery, setComposeQuery] = useState("");
  const [composePeers, setComposePeers] = useState<ComposePeer[]>([]);
  const [composeBusy, setComposeBusy] = useState<string | null>(null);
  const seenMessageIds = useRef<Set<string>>(new Set());
  const activeIdRef = useRef<string | null>(null);
  const viewerIdRef = useRef<string | null>(null);
  const threadsRef = useRef<Thread[]>([]);
  const readAtRef = useRef<Map<string, string>>(readMapFromStorage());
  const logRef = useRef<HTMLDivElement | null>(null);
  const logEndRef = useRef<HTMLDivElement | null>(null);
  const [, bumpRead] = useState(0);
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

  const scrollLogToBottom = useCallback((behavior: ScrollBehavior = "auto") => {
    logEndRef.current?.scrollIntoView({ block: "end", behavior });
  }, []);

  useEffect(() => {
    if (!activeId || messages.length === 0) return;
    scrollLogToBottom("auto");
  }, [activeId, messages, scrollLogToBottom]);

  const activeThread = useMemo(
    () => threads.find((t) => t.id === activeId) ?? null,
    [threads, activeId],
  );

  const filteredThreads = useMemo(() => {
    const q = threadQuery.trim().toLowerCase();
    if (!q) return threads;
    return threads.filter((t) => {
      const hay = `${t.peerHandle} ${t.peerDisplayName} ${t.lastBody ?? ""}`.toLowerCase();
      return hay.includes(q);
    });
  }, [threads, threadQuery]);

  const markThreadRead = useCallback((threadId: string, at?: string) => {
    const stamp = at ?? new Date().toISOString();
    readAtRef.current.set(threadId, stamp);
    writeMapToStorage(readAtRef.current);
    bumpRead((n) => n + 1);
  }, []);

  const isThreadUnread = useCallback(
    (thread: Thread) => {
      if (!thread.lastAt) return false;
      if (activeIdRef.current === thread.id) return false;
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
              title: `New message from @${peer}`,
              body: "Open Messages to read it.",
              tag: `esi-dm-${m.id}`,
              href: "/explore/messages",
            });
          }
        }
        if (activeIdRef.current === threadId) {
          setMessages(nextMessages);
          if (nextViewer) setViewerId(nextViewer);
          const last = nextMessages[nextMessages.length - 1];
          markThreadRead(threadId, last?.createdAt ?? new Date().toISOString());
        }
      } catch (e) {
        if (!opts?.silent) {
          setStatus(e instanceof Error ? e.message : "Could not open thread");
        }
      }
    },
    [peerHandle, markThreadRead],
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
        if (!res.ok) throw new Error(data?.message || "Could not start chat");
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

  useEffect(() => {
    void loadThreads();
  }, [loadThreads]);

  useEffect(() => {
    if (isOwner || !peerHandle || !viewerSignedIn) return;
    if (peerBootstrappedRef.current === peerHandle) return;
    peerBootstrappedRef.current = peerHandle;
    void startWithPeer();
  }, [isOwner, peerHandle, viewerSignedIn, startWithPeer]);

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
        markThreadRead(activeId, msg.createdAt);
        requestAnimationFrame(() => scrollLogToBottom("smooth"));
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

  const chatOpen = Boolean(activeId);
  const layoutClass = sheet ? " ii1-msgs--sheet" : "";
  const chatClass = chatOpen ? " is-chat-open" : "";

  const inboxHead = sheet ? (
    <header className="ii1-msgs__topbar">
      <div className="ii1-msgs__topbar-main">
        <h1 className="ii1-msgs__topbar-title">Messages</h1>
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
        {isOwner ? (
          <button
            type="button"
            className="ii1-msgs__icon-btn"
            aria-label="New message"
            onClick={() => setComposeOpen(true)}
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
  ) : (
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
  );

  return (
    <section className={`ii1-msgs${layoutClass}`} aria-label="Messages">
      {sheet ? inboxHead : null}
      <div className={`ii1-msgs__layout${chatClass}`}>
        <aside className="ii1-msgs__inbox" aria-label="Inbox">
          {!sheet ? inboxHead : null}
          {isOwner ? (
            <label className="ii1-msgs__search">
              <span className="sr-only">Search messages</span>
              <span className="ii1-msgs__search-icon" aria-hidden>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                  <circle cx="11" cy="11" r="6.5" stroke="currentColor" strokeWidth="1.5" />
                  <path d="M16 16l4.5 4.5" stroke="currentColor" strokeWidth="1.5" />
                </svg>
              </span>
              <input
                type="search"
                className="ii1-msgs__search-input"
                placeholder="Search messages"
                value={threadQuery}
                onChange={(e) => setThreadQuery(e.target.value)}
                aria-label="Search messages"
              />
            </label>
          ) : null}
          {!sheet && isBrowserNotificationSupported() ? (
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
            {filteredThreads.map((t) => {
              const unread = isThreadUnread(t);
              const timeLabel = formatThreadListTime(t.lastAt ?? t.updatedAt);
              return (
                <li key={t.id}>
                  <button
                    type="button"
                    className={`ii1-msgs__thread${activeId === t.id ? " is-active" : ""}${unread ? " is-unread" : ""}`}
                    onClick={() => void openThread(t.id)}
                  >
                    <ThreadAvatar thread={t} />
                    <span className="ii1-msgs__thread-body">
                      <span className="ii1-msgs__thread-top">
                        <span className="ii1-msgs__thread-name">
                          {t.peerDisplayName || t.peerHandle}
                        </span>
                        {timeLabel ? (
                          <time className="ii1-msgs__thread-time" dateTime={t.lastAt ?? t.updatedAt}>
                            {timeLabel}
                          </time>
                        ) : null}
                      </span>
                      <span className="ii1-msgs__thread-bottom">
                        <span className="ii1-msgs__preview">{dmThreadPreviewLabel(t.lastBody)}</span>
                        {unread ? <span className="ii1-msgs__unread" aria-label="Unread" /> : null}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </aside>

        <section className="ii1-msgs__pane" aria-label="Thread">
          {sheet && chatOpen ? (
            <header className="ii1-msgs__chat-head">
              <button
                type="button"
                className="ii1-msgs__back"
                aria-label="Back to inbox"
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
                <>
                  <ThreadAvatar thread={activeThread} />
                  <div className="ii1-msgs__chat-peer">
                    <strong>{activeThread.peerDisplayName || activeThread.peerHandle}</strong>
                    <span>@{activeThread.peerHandle}</span>
                  </div>
                </>
              ) : null}
            </header>
          ) : null}
          {!activeId ? (
            <p className="ii1-msgs__hint ii1-msgs__hint--pane">Select a conversation</p>
          ) : (
            <>
              <div className="ii1-msgs__log" role="log" ref={logRef}>
                {messages.map((m) => (
                  <MessageBubble key={m.id} message={m} viewerId={viewerId} />
                ))}
                <div ref={logEndRef} className="ii1-msgs__log-anchor" aria-hidden />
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

      {composeOpen ? (
        <div className="ii1-msgs__compose-modal" role="dialog" aria-modal="true" aria-label="New message">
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
              <h2>New message</h2>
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
                <li className="ii1-msgs__hint">Search for someone to message.</li>
              ) : (
                composePeers.map((p) => {
                  const src = sanitizeAvatarUrl(p.avatarUrl);
                  return (
                    <li key={p.handle}>
                      <button
                        type="button"
                        className="ii1-msgs__compose-row"
                        disabled={composeBusy === p.handle}
                        onClick={() => void startComposeWith(p.handle)}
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
