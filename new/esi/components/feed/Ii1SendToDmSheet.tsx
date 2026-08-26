"use client";

import { useEffect, useMemo, useState } from "react";
import { buildPostPermalink } from "@/lib/social/share-links";
import { ii1WelcomeHref } from "@/lib/ii1/welcome-href";
import { sanitizeAvatarUrl } from "@/lib/profile/avatar-url";
import { lockBodyScroll } from "@/lib/ui/body-scroll-lock";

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
  /** Face / key-frame URL for Download and image Share when available. */
  mediaUrl?: string | null;
  /** Show a fixed-size shareable preview card (OG still). Default true. */
  showPreview?: boolean;
};

async function tryFetchShareFile(mediaUrl: string): Promise<File | null> {
  try {
    if (mediaUrl.startsWith("data:")) {
      const res = await fetch(mediaUrl);
      const blob = await res.blob();
      const ext = blob.type.includes("png") ? "png" : blob.type.includes("webp") ? "webp" : "jpg";
      return new File([blob], `esi-post.${ext}`, { type: blob.type || "image/jpeg" });
    }
    if (mediaUrl.startsWith("http://") || mediaUrl.startsWith("https://") || mediaUrl.startsWith("/")) {
      const res = await fetch(mediaUrl);
      if (!res.ok) return null;
      const blob = await res.blob();
      if (!blob.type.startsWith("image/")) return null;
      return new File([blob], "esi-post.jpg", { type: blob.type || "image/jpeg" });
    }
  } catch {
    return null;
  }
  return null;
}

function IconCopy() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M10 13a5 5 0 0 0 7.07 0l1.41-1.41a5 5 0 0 0-7.07-7.07L10 6"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <path
        d="M14 11a5 5 0 0 0-7.07 0L5.5 12.4a5 5 0 0 0 7.07 7.07L14 18"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

function IconDownload() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M12 4v11M8 11l4 4 4-4M5 19h14"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function IconShare() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M12 4v10M8 8l4-4 4 4M5 16v2a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-2"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function IconShareImage() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden>
      <rect x="4" y="5" width="16" height="14" rx="2.5" stroke="currentColor" strokeWidth="1.6" />
      <circle cx="9" cy="10" r="1.4" fill="currentColor" />
      <path
        d="M6.5 16.5 10 13l2.2 2.2L15 12l2.5 4.5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M16 4.5v3M14.5 6h3"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

/**
 * Stable II.I share sheet: preview + people Send + bottom actions.
 * One sheet only (no hop to a second share menu) to avoid layout jump and scroll-lock flicker.
 */
export function Ii1SendToDmSheet({
  open,
  onClose,
  postId,
  authorHandle,
  caption,
  viewerSignedIn,
  mediaUrl,
  showPreview = true,
}: Props) {
  const [peers, setPeers] = useState<Peer[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [previewFailed, setPreviewFailed] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);

  const canNativeShare =
    typeof navigator !== "undefined" && typeof navigator.share === "function";
  const hasMedia = Boolean(mediaUrl?.trim());

  useEffect(() => {
    if (!open) return;
    const unlock = lockBodyScroll();
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.stopImmediatePropagation();
        onClose();
      }
    }
    window.addEventListener("keydown", onKey, true);
    return () => {
      unlock();
      window.removeEventListener("keydown", onKey, true);
    };
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setStatus(null);
    setSending(null);
    setPreviewFailed(false);
    setActionBusy(false);
  }, [open, postId]);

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

  function permalink(): string {
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    return buildPostPermalink(origin, authorHandle, postId);
  }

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
      const link = permalink();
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

  async function copyLink() {
    if (actionBusy) return;
    setActionBusy(true);
    setStatus(null);
    try {
      await navigator.clipboard.writeText(permalink());
      setStatus("Link copied");
      window.setTimeout(() => setStatus(null), 2200);
    } catch {
      setStatus("Could not copy link");
    } finally {
      setActionBusy(false);
    }
  }

  async function downloadMedia() {
    if (actionBusy || !mediaUrl?.trim()) return;
    setActionBusy(true);
    setStatus(null);
    try {
      const file = await tryFetchShareFile(mediaUrl.trim());
      if (!file) throw new Error("Could not download");
      const url = URL.createObjectURL(file);
      const a = document.createElement("a");
      a.href = url;
      a.download = file.name;
      a.rel = "noopener";
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
      setStatus("Saved");
      window.setTimeout(() => setStatus(null), 1800);
    } catch {
      setStatus("Could not download");
    } finally {
      setActionBusy(false);
    }
  }

  async function shareNative() {
    if (actionBusy) return;
    setActionBusy(true);
    setStatus(null);
    const link = permalink();
    try {
      if (typeof navigator.share === "function") {
        await navigator.share({
          title: "ESI II.I",
          text: caption?.slice(0, 120) || undefined,
          url: link,
        });
        onClose();
        return;
      }
      await navigator.clipboard.writeText(link);
      setStatus("Link copied");
      window.setTimeout(() => setStatus(null), 2200);
    } catch {
      /* user cancelled or share blocked */
    } finally {
      setActionBusy(false);
    }
  }

  async function shareImage() {
    if (actionBusy || !mediaUrl?.trim()) return;
    setActionBusy(true);
    setStatus(null);
    const link = permalink();
    try {
      await navigator.clipboard.writeText(link).catch(() => undefined);
      const file = await tryFetchShareFile(mediaUrl.trim());
      const canShareFiles =
        typeof navigator.canShare === "function" &&
        !!file &&
        navigator.canShare({ files: [file] });

      if (canShareFiles && file && typeof navigator.share === "function") {
        await navigator.share({
          files: [file],
          title: "ESI II.I",
          text: caption?.slice(0, 120) || link,
          url: link,
        });
        setStatus("Share opened. Link is on your clipboard.");
        window.setTimeout(() => setStatus(null), 2400);
        return;
      }

      if (typeof navigator.share === "function") {
        await navigator.share({
          title: "ESI II.I",
          text: caption?.slice(0, 120) || undefined,
          url: link,
        });
        onClose();
        return;
      }

      setStatus("Link copied");
      window.setTimeout(() => setStatus(null), 2200);
    } catch {
      /* cancelled */
    } finally {
      setActionBusy(false);
    }
  }

  if (!open) return null;

  const ogSrc = `/m/${encodeURIComponent(postId)}/opengraph-image`;

  return (
    <div className="ii1-send-dm" role="dialog" aria-modal="true" aria-label="Send post">
      <button type="button" className="ii1-send-dm__backdrop" aria-label="Close" onClick={onClose} />
      <div className="ii1-send-dm__panel">
        <div className="ii1-send-dm__grab" aria-hidden />

        {showPreview ? (
          <div className="ii1-send-dm__preview" aria-hidden>
            <div className="ii1-send-dm__preview-card">
              {!previewFailed ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={ogSrc}
                  alt=""
                  width={240}
                  height={300}
                  loading="eager"
                  decoding="async"
                  onError={() => setPreviewFailed(true)}
                />
              ) : mediaUrl?.trim() ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={mediaUrl.trim()} alt="" width={240} height={300} />
              ) : (
                <span className="ii1-send-dm__preview-fallback">II.I</span>
              )}
            </div>
          </div>
        ) : null}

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
              <span className="ii1-send-dm__search-icon" aria-hidden>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                  <circle cx="11" cy="11" r="6.5" stroke="currentColor" strokeWidth="1.7" />
                  <path d="M16 16l4 4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
                </svg>
              </span>
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search"
                aria-label="Search people"
                enterKeyHint="search"
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
              />
            </label>
            <div className="ii1-send-dm__people">
              {loading && peers.length === 0 ? (
                <p className="ii1-send-dm__hint">Loading…</p>
              ) : null}
              {!loading && filtered.length === 0 ? (
                <p className="ii1-send-dm__hint">No people yet. Follow someone, then send here.</p>
              ) : null}
              <ul className="ii1-send-dm__grid">
                {filtered.map((peer) => {
                  const avatar = sanitizeAvatarUrl(peer.avatarUrl);
                  const busy = sending === peer.handle;
                  return (
                    <li key={peer.handle}>
                      <button
                        type="button"
                        className="ii1-send-dm__person"
                        disabled={busy || Boolean(sending)}
                        onClick={() => void sendTo(peer)}
                      >
                        <span className="ii1-send-dm__avatar" aria-hidden>
                          {avatar ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={avatar} alt="" />
                          ) : (
                            <span>
                              {(peer.displayName || peer.handle).slice(0, 1).toUpperCase()}
                            </span>
                          )}
                        </span>
                        <span className="ii1-send-dm__name">
                          {busy ? "…" : peer.displayName || peer.handle}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          </>
        )}

        {status ? <p className="ii1-send-dm__status">{status}</p> : null}

        <div className="ii1-send-dm__actions" role="group" aria-label="Share actions">
          <button
            type="button"
            className="ii1-send-dm__action"
            disabled={actionBusy}
            onClick={() => void copyLink()}
          >
            <span className="ii1-send-dm__action-icon">
              <IconCopy />
            </span>
            <span className="ii1-send-dm__action-label">Copy link</span>
          </button>
          {hasMedia ? (
            <button
              type="button"
              className="ii1-send-dm__action"
              disabled={actionBusy}
              onClick={() => void downloadMedia()}
            >
              <span className="ii1-send-dm__action-icon">
                <IconDownload />
              </span>
              <span className="ii1-send-dm__action-label">Download</span>
            </button>
          ) : null}
          <button
            type="button"
            className="ii1-send-dm__action"
            disabled={actionBusy}
            onClick={() => void shareNative()}
          >
            <span className="ii1-send-dm__action-icon ii1-send-dm__action-icon--accent">
              <IconShare />
            </span>
            <span className="ii1-send-dm__action-label">{canNativeShare ? "Share" : "Copy"}</span>
          </button>
          {hasMedia ? (
            <button
              type="button"
              className="ii1-send-dm__action"
              disabled={actionBusy}
              onClick={() => void shareImage()}
            >
              <span className="ii1-send-dm__action-icon ii1-send-dm__action-icon--warm">
                <IconShareImage />
              </span>
              <span className="ii1-send-dm__action-label">Share image</span>
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
