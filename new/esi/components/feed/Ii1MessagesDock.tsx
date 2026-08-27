"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { onHardNavClick } from "@/lib/nav/hard-navigate";
import { sanitizeAvatarUrl } from "@/lib/profile/avatar-url";

type DockThread = {
  id: string;
  peerHandle: string;
  peerDisplayName: string;
  peerAvatarUrl?: string;
  lastBody?: string;
};

/** Desktop / laptop only. Phone uses the Line tab. */
const DESKTOP_MQ = "(min-width: 821px)";

/**
 * Instagram / Line style floating Line popup (bottom-right).
 * Collapsed pill + expand panel with recent threads.
 */
export function Ii1MessagesDock() {
  const pathname = usePathname() ?? "";
  const [open, setOpen] = useState(false);
  const [desktop, setDesktop] = useState(false);
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [threads, setThreads] = useState<DockThread[]>([]);
  const rootRef = useRef<HTMLDivElement | null>(null);

  const hidePath =
    pathname.startsWith("/explore/line") ||
    pathname.startsWith("/explore/messages") ||
    pathname.startsWith("/portfolio/messages") ||
    pathname.startsWith("/portfolio/line") ||
    pathname.startsWith("/explore/phone") ||
    pathname.startsWith("/login");

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia(DESKTOP_MQ);
    const apply = () => {
      setDesktop(mq.matches);
      if (!mq.matches) setOpen(false);
    };
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, []);

  const hide = hidePath || !desktop;

  useEffect(() => {
    if (hide) {
      setOpen(false);
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch("/api/messages", { credentials: "include", cache: "no-store" });
        if (cancelled) return;
        if (res.status === 401) {
          setSignedIn(false);
          setThreads([]);
          return;
        }
        setSignedIn(true);
        if (!res.ok) return;
        const data = (await res.json().catch(() => ({}))) as { threads?: DockThread[] };
        setThreads(Array.isArray(data.threads) ? data.threads.slice(0, 8) : []);
      } catch {
        if (!cancelled) setSignedIn(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [hide, pathname]);

  useEffect(() => {
    if (!open) return;
    function onDoc(e: MouseEvent) {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onDoc);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (hide) return null;

  const avatars = threads
    .map((t) => ({
      key: t.id,
      url: sanitizeAvatarUrl(t.peerAvatarUrl) ?? undefined,
      label: (t.peerDisplayName || t.peerHandle || "?").slice(0, 1).toUpperCase(),
    }))
    .slice(0, 3);

  const href =
    signedIn === false
      ? `/login?next=${encodeURIComponent("/explore/line?surface=inbox")}`
      : "/explore/line?surface=inbox";

  return (
    <div className={`ii1-msg-dock${open ? " is-open" : ""}`} ref={rootRef}>
      {open ? (
        <div className="ii1-msg-dock__panel" role="dialog" aria-label="Line">
          <header className="ii1-msg-dock__head">
            <strong>Line</strong>
            <Link href={href} className="ii1-msg-dock__open-all" onClick={(e) => onHardNavClick(href, e)}>
              Open inbox
            </Link>
          </header>
          {signedIn === false ? (
            <p className="ii1-msg-dock__empty">
              <Link href={href} onClick={(e) => onHardNavClick(href, e)}>
                Sign in
              </Link>{" "}
              to see threads.
            </p>
          ) : threads.length === 0 ? (
            <p className="ii1-msg-dock__empty">No threads yet. Line someone from their profile.</p>
          ) : (
            <ul className="ii1-msg-dock__list">
              {threads.map((t) => (
                <li key={t.id}>
                  <Link
                    href="/explore/line?surface=inbox"
                    className="ii1-msg-dock__row"
                    onClick={(e) => onHardNavClick("/explore/line?surface=inbox", e)}
                  >
                    <span className="ii1-msg-dock__avatar" aria-hidden>
                      {sanitizeAvatarUrl(t.peerAvatarUrl) ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={sanitizeAvatarUrl(t.peerAvatarUrl) as string} alt="" />
                      ) : (
                        (t.peerDisplayName || t.peerHandle).slice(0, 1).toUpperCase()
                      )}
                    </span>
                    <span className="ii1-msg-dock__meta">
                      <strong>{t.peerDisplayName || t.peerHandle}</strong>
                      <small>{t.lastBody || `@${t.peerHandle}`}</small>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}

      <button
        type="button"
        className="ii1-msg-dock__pill"
        aria-expanded={open}
        aria-label="Line"
        onClick={() => setOpen((v) => !v)}
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
          <path
            d="M4.5 6.5h15v9.5H9.2L4.5 20v-13.5Z"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
        </svg>
        <span>Line</span>
        {avatars.length > 0 ? (
          <span className="ii1-msg-dock__faces" aria-hidden>
            {avatars.map((a) => (
              <span key={a.key} className="ii1-msg-dock__face">
                {a.url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={a.url} alt="" />
                ) : (
                  a.label
                )}
              </span>
            ))}
          </span>
        ) : null}
      </button>
    </div>
  );
}
