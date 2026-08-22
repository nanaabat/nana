"use client";

import { useEffect, useRef, useState } from "react";
import {
  buildOutgoingShareText,
  buildPostPermalink,
  buildShareTargets,
  resolveInstagramStoryPlan,
  type ShareChannel,
} from "@/lib/social/share-links";

type Props = {
  handle: string;
  postId: string;
  caption?: string;
  /** Optional media URL for Web Share Level 2 (Stories / TikTok / Instagram handoff). */
  mediaUrl?: string;
  open: boolean;
  onClose: () => void;
};

async function tryFetchShareFile(
  mediaUrl: string,
  allowVideo: boolean,
): Promise<File | null> {
  try {
    if (mediaUrl.startsWith("data:")) {
      const res = await fetch(mediaUrl);
      const blob = await res.blob();
      const isVideo = blob.type.startsWith("video/");
      if (isVideo && !allowVideo) return null;
      if (!isVideo && !blob.type.startsWith("image/")) return null;
      const ext = isVideo
        ? "mp4"
        : blob.type.includes("png")
          ? "png"
          : blob.type.includes("webp")
            ? "webp"
            : "jpg";
      return new File([blob], `ii1-post.${ext}`, { type: blob.type || (isVideo ? "video/mp4" : "image/jpeg") });
    }
    if (mediaUrl.startsWith("http://") || mediaUrl.startsWith("https://") || mediaUrl.startsWith("/")) {
      const res = await fetch(mediaUrl);
      if (!res.ok) return null;
      const blob = await res.blob();
      const isVideo = blob.type.startsWith("video/");
      if (isVideo && !allowVideo) return null;
      if (!isVideo && !blob.type.startsWith("image/")) return null;
      const ext = isVideo ? "mp4" : "jpg";
      return new File([blob], `ii1-post.${ext}`, { type: blob.type || (isVideo ? "video/mp4" : "image/jpeg") });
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
  const pasteText = buildOutgoingShareText({ permalink, handle, caption });
  const targets = buildShareTargets(permalink, caption);

  async function copyText(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      return true;
    } catch {
      return false;
    }
  }

  function flashHint(message: string) {
    setStoryHint(message);
    window.setTimeout(() => {
      setCopied(false);
      setStoryHint(null);
    }, 3200);
  }

  async function shareFileIfPossible(file: File, text: string): Promise<boolean> {
    const canShareFiles =
      typeof navigator.canShare === "function" && navigator.canShare({ files: [file] });
    if (!canShareFiles || typeof navigator.share !== "function") return false;
    try {
      await navigator.share({
        files: [file],
        title: handle ? `@${handle.replace(/^@+/, "")} on II.I` : "II.I",
        text,
      });
      return true;
    } catch {
      return false;
    }
  }

  async function runInstagramStory() {
    const file = mediaUrl ? await tryFetchShareFile(mediaUrl, false) : null;
    const canShareFiles =
      typeof navigator.canShare === "function" &&
      !!file &&
      navigator.canShare({ files: [file] });

    const plan = resolveInstagramStoryPlan({
      userAgent: navigator.userAgent,
      canShareFiles,
      hasMediaFile: !!file,
    });

    await copyText(permalink);

    if (plan.strategy === "web_share_file" && file) {
      const shared = await shareFileIfPossible(file, pasteText);
      if (shared) {
        flashHint("Share sheet opened. Pick Stories if your device offers it. Link is copied for a sticker.");
        return;
      }
    }

    window.open(plan.openHref, "_blank", "noopener,noreferrer");
    flashHint("Link copied. Add it as a Story sticker or paste it in your bio. Captions are not tappable.");
  }

  async function runPasteMedia(channel: "tiktok" | "instagram") {
    const allowVideo = channel === "tiktok" || channel === "instagram";
    const file = mediaUrl ? await tryFetchShareFile(mediaUrl, allowVideo) : null;
    const copiedOk = await copyText(pasteText);
    const where = channel === "tiktok" ? "TikTok" : "Instagram";

    if (file) {
      const shared = await shareFileIfPossible(file, pasteText);
      if (shared) {
        flashHint(
          `${where} captions are not tappable. Photo or video handed off. Link is copied for your bio or Story.`,
        );
        return;
      }
    }

    window.open(
      channel === "tiktok" ? "https://www.tiktok.com/" : "https://www.instagram.com/",
      "_blank",
      "noopener,noreferrer",
    );
    flashHint(
      copiedOk
        ? `Caption and link copied. ${where} does not open links in captions. Paste the link in your bio or Story.`
        : `Copy the II.I link, then paste it in your ${where} bio or Story.`,
    );
  }

  async function run(channel: ShareChannel) {
    if (channel === "instagram_story") {
      await runInstagramStory();
      return;
    }
    if (channel === "copy") {
      const ok = await copyText(permalink);
      flashHint(
        ok
          ? "Link copied. X, WhatsApp, and Messages show a photo card from this URL."
          : "Could not copy. Long-press the address or try Copy link again.",
      );
      return;
    }
    if (channel === "native" && typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: handle ? `@${handle.replace(/^@+/, "")} on II.I` : "II.I",
          text: (caption ?? "").trim().slice(0, 180) || undefined,
          url: permalink,
        });
        onClose();
      } catch {
        // user cancelled
      }
      return;
    }
    if (channel === "tiktok" || channel === "instagram") {
      await runPasteMedia(channel);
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
                <span className="ii1-share__item-label">{t.label}</span>
                {t.hint ? <span className="ii1-share__item-hint">{t.hint}</span> : null}
              </button>
            </li>
          ))}
        </ul>
        {copied || storyHint ? (
          <p className="ii1-share__status">{storyHint ?? "Link copied"}</p>
        ) : null}
        <p className="ii1-share__fineprint">
          X, WhatsApp, Messages, Facebook, and LinkedIn show a photo from this II.I link. Instagram and
          TikTok captions are not tappable, so we copy the link for your Story or bio and try to share
          the photo or video on a phone.
        </p>
      </div>
    </div>
  );
}
