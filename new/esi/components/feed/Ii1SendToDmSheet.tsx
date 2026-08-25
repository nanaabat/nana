"use client";

import { useEffect, useMemo, useState } from "react";
import { buildPostPermalink } from "@/lib/social/share-links";
import { ii1WelcomeHref } from "@/lib/ii1/welcome-href";
import { sanitizeAvatarUrl } from "@/lib/profile/avatar-url";

type Peer = {
  handle: string;
  displayName: string;
  avatarUrl?: string | null;
  threadId?: string;
};

type Props = {
  open: boolean;
  onClose: () => void;
  postId: string;
  authorHandle: string;
  caption?: string;
  viewerSignedIn: boolean;
  /** Open external share menu (Stories, copy link, etc.). */
  onShareExternally?: () => void;
};

export function Ii1SendToDmSheet({
  open,
  onClose,
  postId,
  authorHandle,
  caption,
  viewerSignedIn,
  onShareExternally,
}: Props) {
  const [peers, setPeers] = useState<Peer[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  useEffect(() => {
    if (!open || !viewerSignedIn) return;
    let cancelled = false;
    setLoading(true);
    setStatus(null);
    void (async () => {
      try {
        const res = await fetch("/api/messages", { credentials: "include" });
        const data = (await res.json().catch(() => ({}))) as {
          threads?: Array<{
            id: string;
            peerHandle: string;
            peerDisplayName?: string;
            peerAvatarUrl?: string;
          }>;
        };
        if (cancelled) return;
        const rows = (data.threads ?? []).map((t) => ({
          handle: t.peerHandle,
          displayName: t.peerDisplayName || t.peerHandle,
          avatarUrl: t.peerAvatarUrl,
          threadId: t.id,
        }));
        setPeers(rows);
      } catch {
        if (!cancelled) setPeers([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open, viewerSignedIn]);

  useEffect(() => {
    if (!open || !viewerSignedIn) return;
    const q = query.trim();
    if (q.length < 1) return;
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
          const hits = (data.users ?? []).map((u) => ({
            handle: u.handle,
            displayName: u.displayName || u.handle,
            avatarUrl: u.avatarUrl,
          }));
          setPeers((prev) => {
            const by = new Map(prev.map((p) => [p.handle.toLowerCase(), p]));
            for (const h of hits) {
              if (!by.has(h.handle.toLowerCase())) by.set(h.handle.toLowerCase(), h);
            }
            return [...by.values()];
          });
        } catch {
          /* keep prior peers */
        }
      })();
    }, 220);
    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
  }, [query, open, viewerSignedIn]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return peers;
    return peers.filter(
      (p) =>
        p.handle.toLowerCase().includes(q) ||
        p.displayName.toLowerCase().includes(q),
    );
  }, [peers, query]);

  async function sendTo(peer: Peer) {
    if (!viewerSignedIn || sending) return;
    setSending(peer.handle);
    setStatus(null);
    try {
      let threadId = peer.threadId;
      if (!threadId) {
        const start = await fetch("/api/messages", {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ handle: peer.handle }),
        });
        const startData = (await start.json().catch(() => ({}))) as {
          threadId?: string;
          message?: string;
        };
        if (!start.ok || !startData.threadId) {
          throw new Error(startData.message || "Could not open conversation");
        }
        threadId = startData.threadId;
      }
      const origin = typeof window !== "undefined" ? window.location.origin : "";
      const link = buildPostPermalink(origin, authorHandle, postId);
      const body = caption?.trim()
        ? `${caption.trim().slice(0, 160)}\n${link}`
        : link;
      const send = await fetch(`/api/messages/${encodeURIComponent(threadId)}`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body }),
      });
      const sendData = (await send.json().catch(() => ({}))) as { message?: string };
      if (!send.ok) throw new Error(sendData.message || "Could not send");
      setStatus(`Sent to @${peer.handle}`);
      window.setTimeout(() => onClose(), 700);
    } catch (e) {
      setStatus(e instanceof Error ? e.message : "Could not send");
    } finally {
      setSending(null);
    }
  }

  if (!open) return null;

  return (
    <div className="ii1-send-dm" role="dialog" aria-modal="true" aria-label="Send post">
      <button type="button" className="ii1-send-dm__backdrop" aria-label="Close" onClick={onClose} />
      <div className="ii1-send-dm__panel">
        <header className="ii1-send-dm__head">
          <h2>Send</h2>
          <button type="button" className="ii1-send-dm__close" onClick={onClose}>
            Close
          </button>
        </header>
        {!viewerSignedIn ? (
          <div className="ii1-send-dm__guest">
            <p>Sign in to send this process in II.I messages.</p>
            <a
              href={ii1WelcomeHref({
                tab: "signin",
                next: typeof window !== "undefined" ? window.location.pathname : "/explore",
              })}
              className="ii1-profile__btn ii1-profile__btn--primary"
            >
              Sign in
            </a>
          </div>
        ) : (
          <>
            <label className="ii1-send-dm__search">
              <span className="sr-only">Search people</span>
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search people…"
                aria-label="Search people"
                autoFocus
              />
            </label>
            {loading && peers.length === 0 ? (
              <p className="ii1-send-dm__hint">Loading…</p>
            ) : null}
            {!loading && filtered.length === 0 ? (
              <p className="ii1-send-dm__hint">No people yet. Follow someone, then send here.</p>
            ) : null}
            <ul className="ii1-send-dm__list">
              {filtered.map((peer) => {
                const avatar = sanitizeAvatarUrl(peer.avatarUrl);
                return (
                  <li key={peer.handle}>
                    <button
                      type="button"
                      className="ii1-send-dm__row"
                      disabled={sending === peer.handle}
                      onClick={() => void sendTo(peer)}
                    >
                      <span className="ii1-send-dm__avatar" aria-hidden>
                        {avatar ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={avatar} alt="" />
                        ) : (
                          <span>{(peer.displayName || peer.handle).slice(0, 1).toUpperCase()}</span>
                        )}
                      </span>
                      <span className="ii1-send-dm__meta">
                        <strong>{peer.displayName || peer.handle}</strong>
                        <small>@{peer.handle}</small>
                      </span>
                      <span className="ii1-send-dm__go">
                        {sending === peer.handle ? "…" : "Send"}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </>
        )}
        {status ? <p className="ii1-send-dm__status">{status}</p> : null}
        {onShareExternally ? (
          <button
            type="button"
            className="ii1-send-dm__external"
            onClick={() => {
              onClose();
              onShareExternally();
            }}
          >
            Share externally
          </button>
        ) : null}
      </div>
    </div>
  );
}
