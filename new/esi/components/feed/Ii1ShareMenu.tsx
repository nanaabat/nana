"use client";

import { useEffect, useRef, useState } from "react";
import {
  buildPostPermalink,
  buildShareTargets,
  resolveInstagramStoryPlan,
  type ShareChannel,
} from "@/lib/social/share-links";
import { sendPostShareToPeer } from "@/lib/social/post-share-dm";

type Props = {
  handle: string;
  postId: string;
  caption?: string;
  /** Optional media URL for Web Share Level 2 (Stories handoff when the OS allows). */
  mediaUrl?: string;
  open: boolean;
  onClose: () => void;
};

type InboxThread = {
  id: string;
  peerHandle: string;
  peerDisplayName: string;
  lastBody?: string;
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

export function Ii1ShareMenu({ handle, postId, caption, mediaUrl, open, onClose }: Props) {
  const panelRef = useRef<HTMLDivElement>(null);
  const [copied, setCopied] = useState(false);
  const [storyHint, setStoryHint] = useState<string | null>(null);
  const [mode, setMode] = useState<"channels" | "messages">("channels");
  const [threads, setThreads] = useState<InboxThread[]>([]);
  const [threadsLoading, setThreadsLoading] = useState(false);
  const [peerDraft, setPeerDraft] = useState("");
  const [shareStatus, setShareStatus] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!open) {
      setMode("channels");
      setCopied(false);
      setStoryHint(null);
      setShareStatus(null);
      setPeerDraft("");
      setSending(false);
      return;
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        if (mode === "messages") {
          setMode("channels");
          setShareStatus(null);
          return;
        }
        onClose();
      }
    }
    function onPointer(e: MouseEvent) {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) onClose();
    }
    window.addEventListener("keydown", onKey);
    window.addEventListener("mousedown", onPointer);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("mousedown", onPointer);
    };
  }, [open, onClose, mode]);

  useEffect(() => {
    if (!open || mode !== "messages") return;
    let cancelled = false;
    setThreadsLoading(true);
    void (async () => {
      try {
        const res = await fetch("/api/messages", { credentials: "include", cache: "no-store" });
        if (cancelled) return;
        if (res.status === 401) {
          setShareStatus("Sign in to share into Messages");
          setThreads([]);
          return;
        }
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          setShareStatus(typeof data?.message === "string" ? data.message : "Could not load inbox");
          setThreads([]);
          return;
        }
        setThreads((data.threads as InboxThread[]) ?? []);
        setShareStatus(null);
      } catch {
        if (!cancelled) setShareStatus("Could not load inbox");
      } finally {
        if (!cancelled) setThreadsLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open, mode]);

  if (!open || typeof window === "undefined") return null;

  const permalink = buildPostPermalink(window.location.origin, handle, postId);
  const targets = buildShareTargets(permalink, caption);

  async function runInstagramStory() {
    const file = mediaUrl ? await tryFetchShareFile(mediaUrl) : null;
    const canShareFiles =
      typeof navigator.canShare === "function" &&
      !!file &&
      navigator.canShare({ files: [file] });

    const plan = resolveInstagramStoryPlan({
      userAgent: navigator.userAgent,
      canShareFiles,
      hasMediaFile: !!file,
    });

    try {
      await navigator.clipboard.writeText(permalink);
      setCopied(true);
    } catch {
      // clipboard may be blocked; continue
    }

    if (plan.strategy === "web_share_file" && file && typeof navigator.share === "function") {
      try {
        await navigator.share({
          files: [file],
          title: "ESI II.I",
          text: caption?.slice(0, 120) || permalink,
          url: permalink,
        });
        setStoryHint("Share sheet opened. Pick Instagram if your device offers it.");
        window.setTimeout(() => {
          setCopied(false);
          setStoryHint(null);
        }, 2800);
        return;
      } catch {
        // fall through to open
      }
    }

    window.open(plan.openHref, "_blank", "noopener,noreferrer");
    setStoryHint("Link copied. Paste it into your Instagram Story.");
    window.setTimeout(() => {
      setCopied(false);
      setStoryHint(null);
    }, 2800);
  }

  async function sendToPeer(peerHandle: string, threadId?: string) {
    if (sending) return;
    setSending(true);
    setShareStatus(null);
    try {
      const result = await sendPostShareToPeer({
        peerHandle,
        threadId,
        origin: window.location.origin,
        handle,
        postId,
        caption,
      });
      setShareStatus(`Sent to @${result.peerHandle}`);
      window.setTimeout(() => onClose(), 900);
    } catch (e) {
      setShareStatus(e instanceof Error ? e.message : "Could not send");
    } finally {
      setSending(false);
    }
  }

  async function run(channel: ShareChannel) {
    if (channel === "messages") {
      setMode("messages");
      setShareStatus(null);
      return;
    }
    if (channel === "instagram_story") {
      await runInstagramStory();
      return;
    }
    if (channel === "copy") {
      try {
        await navigator.clipboard.writeText(permalink);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2200);
      } catch {
        // ignore
      }
      return;
    }
    if (channel === "native" && typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: "ESI II.I",
          text: caption?.slice(0, 120) || undefined,
          url: permalink,
        });
        onClose();
      } catch {
        // user cancelled
      }
      return;
    }
    const target = targets.find((t) => t.channel === channel);
    if (target?.href) {
      window.open(target.href, "_blank", "noopener,noreferrer");
      onClose();
    }
  }

  return (
    <div className="ii1-share" role="dialog" aria-label="Share post">
      <div className="ii1-share__panel" ref={panelRef}>
        <header className="ii1-share__head">
          <p className="ii1-share__title">{mode === "messages" ? "Share to Messages" : "Share"}</p>
          <button type="button" className="ii1-share__close" aria-label="Close" onClick={onClose}>
            ×
          </button>
        </header>

        {mode === "channels" ? (
          <>
            <ul className="ii1-share__list">
              {targets.map((t) => (
                <li key={t.channel}>
                  <button type="button" className="ii1-share__item" onClick={() => void run(t.channel)}>
                    {t.label}
                  </button>
                </li>
              ))}
            </ul>
            {copied || storyHint ? (
              <p className="ii1-share__status">{storyHint ?? "Link copied"}</p>
            ) : null}
            <p className="ii1-share__fineprint">
              Instagram Stories cannot be posted directly from the web without Meta&apos;s native SDK.
            </p>
          </>
        ) : (
          <div className="ii1-share__messages">
            <button
              type="button"
              className="ii1-share__back"
              onClick={() => {
                setMode("channels");
                setShareStatus(null);
              }}
            >
              Back
            </button>
            <p className="ii1-share__messages-lead">
              Sends a deep link to @{handle.replace(/^@/, "")}
              {caption?.trim() ? " with a short caption preview." : "."}
            </p>
            <form
              className="ii1-share__peer-form"
              onSubmit={(e) => {
                e.preventDefault();
                void sendToPeer(peerDraft);
              }}
            >
              <input
                value={peerDraft}
                onChange={(e) => setPeerDraft(e.target.value)}
                placeholder="@handle"
                aria-label="Peer handle"
                autoComplete="off"
                spellCheck={false}
                disabled={sending}
              />
              <button type="submit" disabled={sending || !peerDraft.trim()}>
                {sending ? "…" : "Send"}
              </button>
            </form>
            {threadsLoading ? <p className="ii1-share__status">Loading conversations…</p> : null}
            {!threadsLoading && threads.length > 0 ? (
              <ul className="ii1-share__list ii1-share__list--threads" aria-label="Recent conversations">
                {threads.slice(0, 8).map((t) => (
                  <li key={t.id}>
                    <button
                      type="button"
                      className="ii1-share__item"
                      disabled={sending}
                      onClick={() => void sendToPeer(t.peerHandle, t.id)}
                    >
                      <span className="ii1-share__peer">@{t.peerHandle}</span>
                      {t.lastBody ? (
                        <span className="ii1-share__peer-preview">{t.lastBody}</span>
                      ) : null}
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
            {!threadsLoading && threads.length === 0 && !shareStatus ? (
              <p className="ii1-share__status">No conversations yet. Enter a handle above.</p>
            ) : null}
            {shareStatus ? <p className="ii1-share__status">{shareStatus}</p> : null}
          </div>
        )}
      </div>
    </div>
  );
}
