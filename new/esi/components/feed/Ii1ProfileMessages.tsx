"use client";

import { useCallback, useEffect, useRef, useState, type DragEvent } from "react";
import {
  isBrowserNotificationSupported,
  readBrowserNotifyEnabled,
  requestBrowserNotificationPermission,
  showBrowserChatNotification,
  writeBrowserNotifyEnabled,
} from "@/lib/chat/browser-notifications";
import {
  ESI_PENDING_POST_SHARE_EVENT,
  consumePendingPostShare,
  dataTransferHasPostShare,
  peekPendingPostShare,
  readPostShareFromDataTransfer,
  sendPostShareToPeer,
  splitMessageBodyLinks,
  type Ii1PostSharePayload,
} from "@/lib/social/post-share-dm";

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

function MessageBody({ body }: { body: string }) {
  const parts = splitMessageBodyLinks(body);
  return (
    <p>
      {parts.map((part, i) =>
        part.type === "link" ? (
          <a key={`${i}-${part.value}`} href={part.value} className="ii1-msgs__link">
            {part.value}
          </a>
        ) : (
          <span key={`${i}-t`}>{part.value}</span>
        ),
      )}
    </p>
  );
}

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
  const [status, setStatus] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [browserNotifyOn, setBrowserNotifyOn] = useState(false);
  const [dropActive, setDropActive] = useState(false);
  const [pendingShare, setPendingShare] = useState<Ii1PostSharePayload | null>(null);
  const seenMessageIds = useRef<Set<string>>(new Set());
  const activeIdRef = useRef<string | null>(null);
  const viewerIdRef = useRef<string | null>(null);
  const threadsRef = useRef<Thread[]>([]);
  /** Avoid re-POSTing /api/messages when callback identities churn. */
  const peerBootstrappedRef = useRef<string | null>(null);
  const dragDepthRef = useRef(0);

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
        window.location.href = `/login?next=/u/${peerHandle}`;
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

  useEffect(() => {
    if (!viewerSignedIn) return;
    const existing = peekPendingPostShare();
    if (existing) setPendingShare(existing);

    function onPending(e: Event) {
      const detail = (e as CustomEvent<Ii1PostSharePayload>).detail;
      if (detail?.handle && detail?.postId) setPendingShare(detail);
    }
    window.addEventListener(ESI_PENDING_POST_SHARE_EVENT, onPending as EventListener);
    return () => window.removeEventListener(ESI_PENDING_POST_SHARE_EVENT, onPending as EventListener);
  }, [viewerSignedIn]);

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

  async function deliverPostShare(
    payload: Ii1PostSharePayload,
    target: { threadId?: string; peerHandle: string },
  ) {
    if (sending) return;
    setSending(true);
    setStatus(null);
    try {
      const result = await sendPostShareToPeer({
        peerHandle: target.peerHandle,
        threadId: target.threadId,
        origin: window.location.origin,
        handle: payload.handle,
        postId: payload.postId,
        caption: payload.caption,
      });
      consumePendingPostShare();
      setPendingShare(null);
      await loadThreads();
      await openThread(result.threadId);
      setStatus(`Shared @${payload.handle}'s post with @${result.peerHandle}`);
    } catch (e) {
      setStatus(e instanceof Error ? e.message : "Could not share post");
    } finally {
      setSending(false);
      setDropActive(false);
      dragDepthRef.current = 0;
    }
  }

  function onDragEnter(e: DragEvent) {
    if (!dataTransferHasPostShare(e.dataTransfer)) return;
    e.preventDefault();
    dragDepthRef.current += 1;
    setDropActive(true);
  }

  function onDragLeave(e: DragEvent) {
    if (!dataTransferHasPostShare(e.dataTransfer)) return;
    e.preventDefault();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) setDropActive(false);
  }

  function onDragOver(e: DragEvent) {
    if (!dataTransferHasPostShare(e.dataTransfer)) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "copy";
  }

  async function onDropRoot(e: DragEvent) {
    if (!dataTransferHasPostShare(e.dataTransfer)) return;
    e.preventDefault();
    dragDepthRef.current = 0;
    setDropActive(false);
    const payload = readPostShareFromDataTransfer(e.dataTransfer);
    if (!payload) {
      setStatus("Could not read that post");
      return;
    }
    if (!viewerSignedIn) {
      setStatus("Sign in to share into Messages");
      return;
    }
    const active = activeId ? threads.find((t) => t.id === activeId) : null;
    if (active) {
      await deliverPostShare(payload, { threadId: active.id, peerHandle: active.peerHandle });
      return;
    }
    setPendingShare(payload);
    setStatus("Drop onto a conversation, or select one below");
  }

  async function onDropThread(e: DragEvent, thread: Thread) {
    if (!dataTransferHasPostShare(e.dataTransfer)) return;
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current = 0;
    setDropActive(false);
    const payload = readPostShareFromDataTransfer(e.dataTransfer);
    if (!payload) {
      setStatus("Could not read that post");
      return;
    }
    await deliverPostShare(payload, { threadId: thread.id, peerHandle: thread.peerHandle });
  }

  async function sendPendingToActive() {
    if (!pendingShare || !activeId) return;
    const active = threads.find((t) => t.id === activeId);
    if (!active) {
      setStatus("Select a conversation first");
      return;
    }
    await deliverPostShare(pendingShare, { threadId: active.id, peerHandle: active.peerHandle });
  }

  if (!viewerSignedIn) {
    return (
      <div className="ii1-msgs">
        <p className="ii1-profile__empty">
          Sign in to message creators.{" "}
          <a href={`/login?next=${encodeURIComponent(peerHandle ? `/u/${peerHandle}` : "/explore/profile")}`}>
            Sign in
          </a>
        </p>
      </div>
    );
  }

  return (
    <div
      className={`ii1-msgs${dropActive ? " is-drop-target" : ""}`}
      aria-label="Messages"
      onDragEnter={onDragEnter}
      onDragLeave={onDragLeave}
      onDragOver={onDragOver}
      onDrop={(e) => void onDropRoot(e)}
    >
      {pendingShare ? (
        <div className="ii1-msgs__pending" role="status">
          <p>
            Ready to share @{pendingShare.handle}
            {pendingShare.caption ? `: ${pendingShare.caption.slice(0, 80)}` : ""}
          </p>
          <div className="ii1-msgs__pending-actions">
            <button
              type="button"
              className="ii1-msgs__pending-send"
              disabled={sending || !activeId}
              onClick={() => void sendPendingToActive()}
            >
              {activeId ? "Send to open chat" : "Select a chat"}
            </button>
            <button
              type="button"
              className="ii1-msgs__pending-dismiss"
              onClick={() => {
                consumePendingPostShare();
                setPendingShare(null);
              }}
            >
              Dismiss
            </button>
          </div>
        </div>
      ) : null}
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
          {isBrowserNotificationSupported() ? (
            <button type="button" className="ii1-msgs__notify" onClick={() => void toggleBrowserNotify()}>
              {browserNotifyOn ? "Browser alerts on" : "Enable browser alerts"}
            </button>
          ) : null}
          <p className="ii1-msgs__drop-hint">Drag a post here to share its link into a chat.</p>
          {loading && threads.length === 0 ? <p className="ii1-msgs__hint">Loading…</p> : null}
          {!loading && threads.length === 0 ? (
            <p className="ii1-msgs__hint">
              {isOwner
                ? "No conversations yet. When someone messages you, threads appear here."
                : "Starting conversation…"}
            </p>
          ) : null}
          <ul className="ii1-msgs__thread-list">
            {threads.map((t) => (
              <li key={t.id}>
                <button
                  type="button"
                  className={`ii1-msgs__thread${activeId === t.id ? " is-active" : ""}`}
                  onClick={() => {
                    void openThread(t.id);
                  }}
                  onDragOver={(e) => {
                    if (!dataTransferHasPostShare(e.dataTransfer)) return;
                    e.preventDefault();
                    e.stopPropagation();
                    e.dataTransfer.dropEffect = "copy";
                  }}
                  onDrop={(e) => void onDropThread(e, t)}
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
            <p className="ii1-msgs__hint">
              {dropActive ? "Drop onto a conversation to send the post link" : "Select a conversation"}
            </p>
          ) : (
            <>
              <div className="ii1-msgs__log" role="log">
                {messages.map((m) => (
                  <div
                    key={m.id}
                    className={`ii1-msgs__bubble${m.senderId === viewerId ? " is-mine" : ""}`}
                  >
                    <MessageBody body={m.body} />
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
                  placeholder={
                    dropActive ? "Drop the post to share its link…" : "Write a message"
                  }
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
      {dropActive ? (
        <p className="ii1-msgs__drop-overlay" aria-live="polite">
          Drop to share post link
          {activeId
            ? ` with @${threads.find((t) => t.id === activeId)?.peerHandle ?? "chat"}`
            : " (pick a conversation)"}
        </p>
      ) : null}
    </div>
  );
}
