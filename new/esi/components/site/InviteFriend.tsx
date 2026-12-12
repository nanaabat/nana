"use client";

import { useEffect, useId, useRef, useState } from "react";
import {
  DOUD_INVITE_BODY,
  DOUD_INVITE_SUBJECT,
  DOUD_PUBLIC_ORIGIN,
} from "@/lib/doud/public-site";

const SHARE_URL = `${DOUD_PUBLIC_ORIGIN}/`;

function isPhoneViewport(): boolean {
  return window.matchMedia("(pointer: coarse) and (max-width: 900px)").matches;
}

/**
 * Phones open the system share sheet. Desktop, and phones without share,
 * open a mailto and a small card with copy link.
 */
export function InviteFriend({
  className = "esi-site-bar__demo esi-site-bar__session",
  subject = DOUD_INVITE_SUBJECT,
  body = DOUD_INVITE_BODY,
  url = SHARE_URL,
}: {
  className?: string;
  subject?: string;
  body?: string;
  url?: string;
}) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const panelId = useId();
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    const onPointer = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onPointer);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onPointer);
    };
  }, [open]);

  async function onClick(event: React.MouseEvent<HTMLAnchorElement>) {
    setCopied(false);
    setNote(null);
    const phone = isPhoneViewport();
    if (phone && typeof navigator.share === "function") {
      event.preventDefault();
      try {
        await navigator.share({
          title: subject,
          text: body,
          url,
        });
        setNote("Shared.");
        setOpen(true);
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setOpen(true);
        window.location.href = `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
      }
      return;
    }
    setOpen(true);
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      setCopied(false);
      setNote("Copy this link: " + url);
    }
  }

  return (
    <div className="doud-invite" ref={rootRef}>
      <a
        className={className}
        href={`mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`}
        onClick={onClick}
        aria-expanded={open}
        aria-controls={panelId}
      >
        Invite a friend
      </a>
      {open ? (
        <div className="doud-invite__panel" id={panelId} role="dialog" aria-label="Invite a friend">
          <p className="doud-invite__title">Invite a friend</p>
          <p className="doud-invite__body">{body}</p>
          <div className="doud-invite__actions">
            <a className="doud-invite__mail" href={`mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`}>
              Send email
            </a>
            <button type="button" className="doud-invite__copy" onClick={() => void copyLink()}>
              {copied ? "Copied" : "Copy link"}
            </button>
          </div>
          {note ? <p className="doud-invite__note">{note}</p> : null}
        </div>
      ) : null}
    </div>
  );
}
