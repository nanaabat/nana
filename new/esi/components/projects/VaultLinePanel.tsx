"use client";

import { useCallback, useEffect, useRef, useState, type DragEvent } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import {
  isBrowserNotificationSupported,
  readBrowserNotifyEnabled,
  requestBrowserNotificationPermission,
  showBrowserChatNotification,
  writeBrowserNotifyEnabled,
} from "@/lib/chat/browser-notifications";
import { chronicleFrameThumbSrc } from "@/lib/chronicle/chronicle-frame-previews";
import {
  CHRONICLE_MOMENT_DRAG_TYPE,
  encodeChronicleMomentChip,
  parseChronicleMomentChip,
  parsePinupLineChip,
  readChronicleMomentDrag,
  threadLineHref,
  vaultChainInboxHref,
} from "@/lib/projects/line";
import type { PublicChronicleFrame } from "@/lib/db/public-chronicle";

type LineMsg = {
  id: string;
  author_id: string;
  author_display_name: string;
  body: string;
  created_at: string;
};

type Props = {
  projectId: string;
  /** Focus compose when URL has line=vault */
  autofocus?: boolean;
  /** Compact drop rail under Chronicle. */
  variant?: "full" | "dock";
};

function stripChipLines(body: string): string {
  return body
    .split("\n")
    .filter(
      (l) =>
        !/^📌\s*Pinup\b/i.test(l) &&
        !/^📌\s*Office Hours\b/i.test(l) &&
        !/^📌\s*Chronicle\b/i.test(l) &&
        !/^line-pinup:/i.test(l) &&
        !/^line-moment:/i.test(l),
    )
    .join("\n")
    .trim();
}

function peerInitials(label: string): string {
  const parts = String(label || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] || ""}${parts[1][0] || ""}`.toUpperCase();
}

function isSealSystemPing(body: string): boolean {
  return /^🔒\s/.test(body.trim());
}

function MomentThumb({ frame }: { frame: PublicChronicleFrame }) {
  const src = chronicleFrameThumbSrc(frame);
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return (
      <span className="esi-vault-line__moment-label" aria-hidden>
        {frame.label || "Moment"}
      </span>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt="" onError={() => setFailed(true)} />
  );
}

export function VaultLinePanel({ projectId, autofocus, variant = "full" }: Props) {
  const [messages, setMessages] = useState<LineMsg[]>([]);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [alert, setAlert] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [dropping, setDropping] = useState(false);
  const [moments, setMoments] = useState<PublicChronicleFrame[]>([]);
  const [viewerId, setViewerId] = useState("");
  const [browserNotifyOn, setBrowserNotifyOn] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const seenIds = useRef<Set<string>>(new Set());
  const primed = useRef(false);
  const sendingRef = useRef(false);

  const load = useCallback(async () => {
    const res = await fetch(`/api/projects/${projectId}/chat`, {
      credentials: "include",
      cache: "no-store",
    });
    const json = (await res.json().catch(() => ({}))) as {
      messages?: LineMsg[];
      error?: string;
      viewer_id?: string;
    };
    if (!res.ok) {
      setError(json.error || "Could not load vault chain.");
      return;
    }
    const next = Array.isArray(json.messages) ? json.messages : [];
    const nextViewer = typeof json.viewer_id === "string" ? json.viewer_id : "";
    if (nextViewer) setViewerId(nextViewer);
    if (sendingRef.current) {
      for (const m of next) seenIds.current.add(m.id);
      return;
    }
    if (primed.current) {
      for (const m of next) {
        if (seenIds.current.has(m.id)) continue;
        seenIds.current.add(m.id);
        if (nextViewer && m.author_id === nextViewer) continue;
        const who = m.author_display_name || "Someone";
        const preview = stripChipLines(m.body) || "New vault chain message";
        setAlert(`${who}: ${preview.slice(0, 140)}`);
        showBrowserChatNotification({
          title: "Vault chain",
          body: `${who}: ${preview.slice(0, 120)}`,
          tag: `esi-vault-${m.id}`,
          href: `/projects/${projectId}?tab=people&line=vault`,
        });
      }
    } else {
      for (const m of next) seenIds.current.add(m.id);
      primed.current = true;
    }
    setMessages(next);
    setError(null);
  }, [projectId]);

  useEffect(() => {
    primed.current = false;
    seenIds.current.clear();
    void load();
    const t = setInterval(() => void load(), 8000);
    return () => clearInterval(t);
  }, [load]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  useEffect(() => {
    if (autofocus) inputRef.current?.focus();
  }, [autofocus]);

  useEffect(() => {
    setBrowserNotifyOn(readBrowserNotifyEnabled());
  }, []);

  useEffect(() => {
    if (!alert) return;
    const t = window.setTimeout(() => setAlert(null), 4200);
    return () => window.clearTimeout(t);
  }, [alert]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch(`/api/projects/${encodeURIComponent(projectId)}/chronicle`, {
          credentials: "include",
          cache: "no-store",
        });
        const json = (await res.json().catch(() => ({}))) as { frames?: PublicChronicleFrame[] };
        if (cancelled || !res.ok) return;
        const frames = Array.isArray(json.frames) ? json.frames : [];
        setMoments(frames.slice(-8).reverse());
      } catch {
        if (!cancelled) setMoments([]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [projectId]);

  async function sendBody(raw: string) {
    const body = raw.trim();
    if (!body || sending) return;
    setSending(true);
    sendingRef.current = true;
    setError(null);
    const tempId = `local-${Date.now()}`;
    const optimistic: LineMsg = {
      id: tempId,
      author_id: viewerId || "me",
      author_display_name: "You",
      body,
      created_at: new Date().toISOString(),
    };
    seenIds.current.add(tempId);
    setMessages((prev) => [...prev, optimistic]);
    setDraft("");
    try {
      const res = await fetch(`/api/projects/${projectId}/chat`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        error?: string;
        message?: LineMsg;
      };
      if (!res.ok) {
        setMessages((prev) => prev.filter((m) => m.id !== tempId));
        seenIds.current.delete(tempId);
        setDraft(body);
        setError(json.error || "Could not send.");
        return;
      }
      if (json.message) {
        seenIds.current.add(json.message.id);
        setMessages((prev) => prev.map((m) => (m.id === tempId ? json.message! : m)));
      } else {
        await load();
      }
    } catch {
      setMessages((prev) => prev.filter((m) => m.id !== tempId));
      seenIds.current.delete(tempId);
      setDraft(body);
      setError("Could not send. Check your connection and try again.");
    } finally {
      sendingRef.current = false;
      setSending(false);
    }
  }

  function send() {
    void sendBody(draft);
  }

  function attachMoment(frame: { stateId: string; label?: string | null }) {
    const chip = encodeChronicleMomentChip({
      stateId: frame.stateId,
      title: frame.label,
    });
    const extra = draft.trim();
    void sendBody(extra ? `${extra}\n${chip}` : chip);
  }

  function onDragOver(e: DragEvent) {
    const types = Array.from(e.dataTransfer.types);
    if (![CHRONICLE_MOMENT_DRAG_TYPE, "text/plain"].some((t) => types.includes(t))) {
      return;
    }
    e.preventDefault();
    e.dataTransfer.dropEffect = "copy";
    setDropping(true);
  }

  function onDrop(e: DragEvent) {
    e.preventDefault();
    setDropping(false);
    const moment = readChronicleMomentDrag(e.dataTransfer);
    if (!moment) return;
    if (moment.projectId && moment.projectId !== projectId) {
      setError("Drop a Chronicle moment from this vault.");
      return;
    }
    attachMoment({ stateId: moment.stateId, label: moment.title });
  }

  async function toggleBrowserNotify() {
    if (!isBrowserNotificationSupported()) {
      setAlert("Browser alerts are not supported here.");
      return;
    }
    if (!browserNotifyOn) {
      const perm = await requestBrowserNotificationPermission();
      if (perm !== "granted") {
        setAlert("Notification permission denied.");
        return;
      }
      writeBrowserNotifyEnabled(true);
      setBrowserNotifyOn(true);
      setAlert("Alerts on for new vault chain messages.");
      return;
    }
    writeBrowserNotifyEnabled(false);
    setBrowserNotifyOn(false);
    setAlert("Alerts off.");
  }

  const dock = variant === "dock";

  return (
    <section
      className={`esi-vault-line${dock ? " esi-vault-line--dock" : ""}${dropping ? " is-drop" : ""}`}
      aria-label="Vault chain"
      onDragOver={onDragOver}
      onDragLeave={() => setDropping(false)}
      onDrop={onDrop}
    >
      <div className="esi-vault-desk__card-head">
        <div>
          <p className="esi-vault-desk__kicker">Vault chain</p>
        </div>
        <div className="esi-vault-line__head-actions">
          {isBrowserNotificationSupported() ? (
            <button type="button" className="esi-vault-desk__chip" onClick={() => void toggleBrowserNotify()}>
              {browserNotifyOn ? "Alerts on" : "Enable alerts"}
            </button>
          ) : null}
          <Link href={vaultChainInboxHref(projectId)} className="esi-vault-desk__chip">
            Also in Chains
          </Link>
        </div>
      </div>

      {error ? <p className="esi-vault-hub__warn">{error}</p> : null}
      {alert ? (
        <p className="esi-vault-line__toast" role="status">
          {alert}
        </p>
      ) : null}

      <div className="esi-vault-line__feed" role="log" aria-live="polite">
        {messages.length === 0 ? (
          <p className="esi-vault-desk__lede">
            {dock
              ? "Drop a Chronicle moment here, or send a line."
              : "No messages yet. Drop a Chronicle moment or say hello."}
          </p>
        ) : (
          messages.map((m) => {
            const pinup = parsePinupLineChip(m.body);
            const moment = parseChronicleMomentChip(m.body);
            const sealPing = isSealSystemPing(m.body);
            const plain = pinup || moment ? stripChipLines(m.body) : sealPing ? m.body.trim() : m.body;
            const mine =
              m.author_id === "me" || (Boolean(viewerId) && m.author_id === viewerId);
            const system = sealPing || Boolean(moment);
            const who = m.author_display_name || "Member";
            return (
              <article
                key={m.id}
                className={`esi-vault-line__row${mine ? " is-mine" : ""}${system ? " is-system" : ""}`}
              >
                {!mine && !system ? (
                  <span className="esi-vault-line__avatar" aria-hidden>
                    {peerInitials(who)}
                  </span>
                ) : null}
                <div className={`esi-vault-line__bubble-wrap${mine ? " is-mine" : ""}`}>
                  {!mine && !system ? (
                    <header className="esi-vault-line__meta">
                      <span>{who}</span>
                      <time dateTime={m.created_at}>
                        {m.created_at ? new Date(m.created_at).toLocaleString() : ""}
                      </time>
                    </header>
                  ) : null}
                  <div
                    className={`esi-vault-line__bubble${mine ? " is-mine" : ""}${system ? " is-system" : ""}`}
                  >
                    {system && sealPing ? (
                      <p className="esi-vault-line__system-label">Seal</p>
                    ) : null}
                    {pinup ? (
                      <Link
                        href={threadLineHref(projectId, pinup.pinupId)}
                        className="esi-vault-line__chip"
                      >
                        Office Hours · {pinup.title}
                      </Link>
                    ) : null}
                    {moment ? (
                      <Link
                        href={`/projects/${projectId}?tab=chronicle#state-${encodeURIComponent(moment.stateId)}`}
                        className="esi-vault-line__chip"
                      >
                        Chronicle · {moment.title}
                      </Link>
                    ) : null}
                    {plain ? <p className="esi-vault-line__body">{plain}</p> : null}
                    {(mine || system) && m.created_at ? (
                      <time className="esi-vault-line__time" dateTime={m.created_at}>
                        {new Date(m.created_at).toLocaleString()}
                      </time>
                    ) : null}
                  </div>
                </div>
              </article>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      {moments.length > 0 ? (
        <div className="esi-vault-line__moments" aria-label="Recent Chronicle moments">
          {moments.map((frame) => (
            <button
              key={frame.stateId}
              type="button"
              className="esi-vault-line__moment"
              title={frame.label || "Moment"}
              aria-label={frame.label || "Chronicle moment"}
              draggable
              onDragStart={(e) => {
                const payload = JSON.stringify({
                  projectId,
                  stateId: frame.stateId,
                  title: frame.label || "Moment",
                });
                e.dataTransfer.effectAllowed = "copy";
                e.dataTransfer.setData(CHRONICLE_MOMENT_DRAG_TYPE, payload);
                e.dataTransfer.setData("text/plain", payload);
              }}
              onClick={() => attachMoment({ stateId: frame.stateId, label: frame.label })}
            >
              <MomentThumb frame={frame} />
            </button>
          ))}
        </div>
      ) : null}

      <div className="esi-vault-line__compose">
        <textarea
          ref={inputRef}
          className="esi-vault-line__input"
          rows={dock ? 2 : 2}
          maxLength={4000}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={dropping ? "Drop moment to send…" : "Message the project…"}
          aria-label="Vault chain message"
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              send();
            }
          }}
        />
        <Button
          type="button"
          className="esi-vault-line__send"
          onClick={() => send()}
          disabled={sending || !draft.trim()}
        >
          {sending ? "Sending…" : "Send"}
        </Button>
      </div>
    </section>
  );
}
