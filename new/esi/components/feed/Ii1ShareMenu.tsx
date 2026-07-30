"use client";

import { useEffect, useRef, useState } from "react";
import {
  buildPostPermalink,
  buildShareTargets,
  resolveInstagramStoryPlan,
  type ShareChannel,
} from "@/lib/social/share-links";

type Props = {
  handle: string;
  postId: string;
  caption?: string;
  /** Optional media URL for Web Share Level 2 (Stories handoff when the OS allows). */
  mediaUrl?: string;
  open: boolean;
  onClose: () => void;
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
        setStoryHint("Share sheet opened — pick Instagram if your device offers it");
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
    setStoryHint(
      plan.strategy === "mobile_intent"
        ? "Link copied — paste into your Instagram Story"
        : "Link copied — paste into your Instagram Story",
    );
    window.setTimeout(() => {
      setCopied(false);
      setStoryHint(null);
    }, 2800);
  }

  async function run(channel: ShareChannel) {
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
        {copied || storyHint ? (
          <p className="ii1-share__status">
            {storyHint ?? "Link copied"}
          </p>
        ) : null}
        <p className="ii1-share__fineprint">
          Instagram Stories cannot be posted directly from the web without Meta&apos;s native SDK.
        </p>
      </div>
    </div>
  );
}
