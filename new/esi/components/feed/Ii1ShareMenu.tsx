"use client";

/**
 * @deprecated Prefer Ii1ShareSheet / Ii1SendToDmSheet (SharePackage adapters).
 * Kept only so old imports do not break; unused in product paths.
 */

import { useEffect, useRef, useState } from "react";
import {
  buildPostPermalink,
  buildShareTargets,
  publicWebShareOrigin,
  resolveInstagramStoryPlan,
  type ShareChannel,
} from "@/lib/social/share-links";
import { requireEngagementSignedIn } from "@/lib/social/ii1-engagement-rail";
import {
  buildFilesOnlyShareData,
  canShareExact,
  isShareAbortError,
  isShareableImageFile,
  shareLinkOnly,
} from "@/lib/social/web-share";
import { lockBodyScroll } from "@/lib/ui/body-scroll-lock";

type Props = {
  handle: string;
  postId: string;
  caption?: string;
  /** Optional media URL for Web Share Level 2 (Stories handoff when the OS allows). */
  mediaUrl?: string;
  open: boolean;
  onClose: () => void;
  /** Secondary verb (IG: repost lives off the primary rail). */
  canRepost?: boolean;
  reposted?: boolean;
  onRepost?: (on: boolean) => void;
  viewerSignedIn?: boolean;
  loginNext?: string | null;
};

async function tryFetchShareFile(mediaUrl: string): Promise<File | null> {
  try {
    if (mediaUrl.startsWith("data:")) {
      const res = await fetch(mediaUrl);
      const blob = await res.blob();
      const type =
        !blob.type || blob.type === "image/jpg" ? "image/jpeg" : blob.type;
      const ext = type.includes("png") ? "png" : type.includes("webp") ? "webp" : "jpg";
      return new File([blob], `esi-post.${ext}`, { type });
    }
    if (mediaUrl.startsWith("http://") || mediaUrl.startsWith("https://") || mediaUrl.startsWith("/")) {
      const res = await fetch(mediaUrl);
      if (!res.ok) return null;
      const blob = await res.blob();
      if (!blob.type.startsWith("image/")) return null;
      const type =
        !blob.type || blob.type === "image/jpg" ? "image/jpeg" : blob.type;
      const ext = type.includes("png") ? "png" : type.includes("webp") ? "webp" : "jpg";
      return new File([blob], `esi-post.${ext}`, { type });
    }
  } catch {
    return null;
  }
  return null;
}

export function Ii1ShareMenu({
  handle,
  postId,
  caption,
  mediaUrl,
  open,
  onClose,
  canRepost = false,
  reposted = false,
  onRepost,
  viewerSignedIn = false,
  loginNext = null,
}: Props) {
  const panelRef = useRef<HTMLDivElement>(null);
  const [copied, setCopied] = useState(false);
  const [storyHint, setStoryHint] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const unlock = lockBodyScroll();
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    function onPointer(e: MouseEvent) {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) onClose();
    }
    window.addEventListener("keydown", onKey);
    window.addEventListener("mousedown", onPointer);
    return () => {
      unlock();
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("mousedown", onPointer);
    };
  }, [open, onClose]);

  if (!open || typeof window === "undefined") return null;

  const permalink = buildPostPermalink(publicWebShareOrigin(window.location.origin), handle, postId);
  const targets = buildShareTargets(permalink, caption);

  async function runInstagramStory() {
    let file: File | null = null;
    try {
      file = mediaUrl ? await tryFetchShareFile(mediaUrl) : null;
    } catch {
      file = null;
    }
    const fileData =
      file && isShareableImageFile(file) ? buildFilesOnlyShareData(file) : null;
    const canShareFiles = !!fileData && canShareExact(fileData);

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

    if (
      plan.strategy === "web_share_file" &&
      fileData &&
      typeof navigator.share === "function"
    ) {
      try {
        /* Files-only: iOS rejects files + url/text and shows "Can't send media". */
        await navigator.share(fileData);
        setStoryHint("Share sheet opened. Save the image or pick Stories if your device offers it.");
        window.setTimeout(() => {
          setCopied(false);
          setStoryHint(null);
        }, 2800);
        return;
      } catch (err) {
        if (isShareAbortError(err)) return;
        /* fall through to open Instagram / intent */
      }
    }

    window.open(plan.openHref, "_blank", "noopener,noreferrer");
    setStoryHint("Link copied. Paste it in Stories so people open this process on II.I.");
    window.setTimeout(() => {
      setCopied(false);
      setStoryHint(null);
    }, 2800);
  }

  async function run(channel: ShareChannel) {
    if (channel === "instagram_story") {
      try {
        await runInstagramStory();
      } catch {
        setStoryHint("Could not share. Link may still be on your clipboard.");
        window.setTimeout(() => setStoryHint(null), 2800);
      }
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
    if (channel === "native") {
      try {
        const outcome = await shareLinkOnly({
          title: "ESI II.I",
          text: caption?.slice(0, 120) || permalink,
          url: permalink,
        });
        if (outcome === "shared_link" || outcome === "cancelled") {
          if (outcome === "shared_link") onClose();
          return;
        }
        if (outcome === "copied") {
          setCopied(true);
          window.setTimeout(() => setCopied(false), 2200);
        }
      } catch {
        /* soft-fail */
      }
      return;
    }
    if (channel === "tiktok" || channel === "instagram" || channel === "instagram_reels") {
      const pasteWhere =
        channel === "tiktok" ? "TikTok" : channel === "instagram_reels" ? "Reels" : "Instagram";
      try {
        await navigator.clipboard.writeText(permalink);
        setCopied(true);
        setStoryHint(`Link copied. Paste it in ${pasteWhere} so people open this process on II.I.`);
      } catch {
        setStoryHint(`Copy the link, then paste it in ${pasteWhere}.`);
      }
      window.open(
        channel === "tiktok"
          ? "https://www.tiktok.com/"
          : channel === "instagram_reels"
            ? "https://www.instagram.com/reels/create/"
            : "https://www.instagram.com/",
        "_blank",
        "noopener,noreferrer",
      );
      window.setTimeout(() => {
        setCopied(false);
        setStoryHint(null);
      }, 2800);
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
          {canRepost && onRepost ? (
            <li>
              <button
                type="button"
                className={`ii1-share__item${reposted ? " is-on" : ""}`}
                onClick={() => {
                  if (!requireEngagementSignedIn(viewerSignedIn, loginNext)) return;
                  onRepost(!reposted);
                  onClose();
                }}
              >
                {reposted ? "Undo repost" : "Repost to your feed"}
              </button>
            </li>
          ) : null}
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
          Share one post. The link opens this process on II.I so people can scrub every moment.
          On web we save or share the image file, copy the link, or open the device share sheet
          when the device allows it.
        </p>
      </div>
    </div>
  );
}
