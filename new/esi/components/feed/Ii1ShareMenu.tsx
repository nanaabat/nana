"use client";

import { useEffect, useRef, useState } from "react";
import { buildPostPermalink, buildShareTargets, type ShareChannel } from "@/lib/social/share-links";

type Props = {
  handle: string;
  postId: string;
  caption?: string;
  open: boolean;
  onClose: () => void;
};

export function Ii1ShareMenu({ handle, postId, caption, open, onClose }: Props) {
  const panelRef = useRef<HTMLDivElement>(null);
  const [copied, setCopied] = useState(false);
  const [storyHint, setStoryHint] = useState(false);

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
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
  }, [open, onClose]);

  if (!open || typeof window === "undefined") return null;

  const permalink = buildPostPermalink(window.location.origin, handle, postId);
  const targets = buildShareTargets(permalink, caption);

  async function run(channel: ShareChannel) {
    if (channel === "copy" || channel === "instagram_story") {
      try {
        await navigator.clipboard.writeText(permalink);
        setCopied(true);
        if (channel === "instagram_story") {
          setStoryHint(true);
          window.open("https://www.instagram.com/", "_blank", "noopener,noreferrer");
        }
        window.setTimeout(() => {
          setCopied(false);
          setStoryHint(false);
        }, 2200);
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
          <p className="ii1-share__title">Share</p>
          <button type="button" className="ii1-share__close" aria-label="Close" onClick={onClose}>
            ×
          </button>
        </header>
        <ul className="ii1-share__list">
          {targets.map((t) => (
            <li key={t.channel}>
              <button type="button" className="ii1-share__item" onClick={() => void run(t.channel)}>
                {t.label}
              </button>
            </li>
          ))}
        </ul>
        {copied ? (
          <p className="ii1-share__status">
            {storyHint
              ? "Link copied — paste into your Instagram Story"
              : "Link copied"}
          </p>
        ) : null}
      </div>
    </div>
  );
}
