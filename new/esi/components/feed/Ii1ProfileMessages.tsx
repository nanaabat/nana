"use client";

import { useCallback, useEffect, useState } from "react";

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
  /** When viewing someone else's profile, open/create a thread with this handle. */
  peerHandle?: string;
  isOwner: boolean;
  viewerSignedIn: boolean;
};

export function Ii1ProfileMessages({ peerHandle, isOwner, viewerSignedIn }: Props) {
  const [threads, setThreads] = useState<Thread[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [viewerId, setViewerId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);

  const loadThreads = useCallback(async () => {
    if (!viewerSignedIn) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/messages", { credentials: "include", cache: "no-store" });
      if (res.status === 401) {
        setStatus("Sign in to use messages");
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
  }, [viewerSignedIn]);

  const openThread = useCallback(async (threadId: string) => {
    setActiveId(threadId);
    setStatus(null);
    try {
      const res = await fetch(`/api/messages/${threadId}`, {
        credentials: "include",
        cache: "no-store",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.message || "Could not open thread");
      setMessages((data.messages as Message[]) ?? []);
      setViewerId(typeof data.viewerId === "string" ? data.viewerId : null);
    } catch (e) {
      setStatus(e instanceof Error ? e.message : "Could not open thread");
    }
  }, []);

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
    if (!isOwner && peerHandle && viewerSignedIn) {
      void startWithPeer();
    }
  }, [isOwner, peerHandle, viewerSignedIn, startWithPeer]);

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
        setMessages((prev) => [...prev, data.message as Message]);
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
          {loading ? <p className="ii1-msgs__hint">Loading…</p> : null}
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
