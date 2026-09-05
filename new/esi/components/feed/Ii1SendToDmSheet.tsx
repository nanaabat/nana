"use client";

import { useEffect, useMemo, useState } from "react";
import {
  availableShareModes,
  type Ii1ShareMode,
} from "@/lib/social/share-modes";
import { ii1WelcomeHref } from "@/lib/ii1/welcome-href";
import {
  downloadIi1CroppedFrames,
  exportIi1PlayVideoFile,
  isIi1PhoneSaveSurface,
  pickIi1ShareAssetUrl,
  renderIi1CroppedShareFile,
  renderIi1CroppedShareFiles,
  saveIi1MediaFilesToDevice,
  triggerBrowserDownload,
  type Ii1ShareExportFrame,
} from "@/lib/media/ii1-share-export";
import { ii1FocalStyle, type Ii1MediaFocal } from "@/lib/morpho/media-focal";
import {
  II1_ASPECT_RATIO,
  normalizeIi1Aspect,
  type Ii1Aspect,
} from "@/lib/morpho/post-formats";
import { sanitizeAvatarUrl } from "@/lib/profile/avatar-url";
import { trackShareEvent } from "@/lib/social/share-analytics";
import {
  adaptChainCard,
  adaptFilesOnly,
  adaptTextLink,
  buildPostSharePackage,
} from "@/lib/social/share-package";
import { shareFileOrLink, shareFilesOnly, shareLinkOnly } from "@/lib/social/web-share";
import { publicWebShareOrigin } from "@/lib/social/share-links";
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
  /** Currently viewed face / slide (not always stamp 0). */
  mediaUrl?: string | null;
  /** Saved crop for the current face. */
  mediaFocal?: Ii1MediaFocal | null;
  /** Post frame ratio used for cropped downloads / play-video. */
  aspect?: Ii1Aspect | string | null;
  projectId?: string | null;
  projectTitle?: string | null;
  slideUrls?: string[];
  /** Slide focals aligned with slideUrls (optional). */
  slideFrames?: Ii1ShareExportFrame[];
  processThumbUrls?: string[];
  /** Process filmstrip frames (url + focal) for play-video / multi download. */
  processFrames?: Ii1ShareExportFrame[];
  activeSlideIndex?: number;
  activeProcessIndex?: number;
  hasProcess?: boolean;
  /** Process stamp id for exact restore (`?stamp=`). */
  stampId?: string | null;
  /** Chronicle / Seal state id (`?state=`). */
  stateId?: string | null;
  /** Fork / quote / seal-from parent. */
  parentId?: string | null;
  vaultHandle?: string | null;
  vaultSlug?: string | null;
  vaultVisibility?: string | null;
  /** Show a fixed-size shareable preview card (OG still). Default true. */
  showPreview?: boolean;
};

async function tryFetchShareFile(
  mediaUrl: string,
  opts?: { aspect?: Ii1Aspect | string | null; focal?: Ii1MediaFocal | null },
): Promise<File | null> {
  const cropped = await renderIi1CroppedShareFile({
    url: mediaUrl,
    aspect: opts?.aspect,
    focal: opts?.focal,
  });
  if (cropped) return cropped;
  try {
    if (mediaUrl.startsWith("data:")) {
      const res = await fetch(mediaUrl);
      const blob = await res.blob();
      const type =
        !blob.type || blob.type === "image/jpg" ? "image/jpeg" : blob.type;
      const ext = type.includes("png") ? "png" : type.includes("webp") ? "webp" : "jpg";
      return new File([blob], `ii1-post.${ext}`, { type });
    }
    if (mediaUrl.startsWith("http://") || mediaUrl.startsWith("https://") || mediaUrl.startsWith("/")) {
      const res = await fetch(mediaUrl);
      if (!res.ok) return null;
      const blob = await res.blob();
      if (!blob.type.startsWith("image/")) return null;
      const type =
        !blob.type || blob.type === "image/jpg" ? "image/jpeg" : blob.type;
      const ext = type.includes("png") ? "png" : type.includes("webp") ? "webp" : "jpg";
      return new File([blob], `ii1-post.${ext}`, { type });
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

function ShareModePreview({
  mode,
  postId,
  mediaUrl,
  mediaFocal,
  aspect,
  slideUrls,
  processThumbUrls,
  projectTitle,
  previewFailed,
  onPreviewError,
}: {
  mode: Ii1ShareMode;
  postId: string;
  mediaUrl?: string | null;
  mediaFocal?: Ii1MediaFocal | null;
  aspect?: Ii1Aspect | string | null;
  slideUrls: string[];
  processThumbUrls: string[];
  projectTitle?: string | null;
  previewFailed: boolean;
  onPreviewError: () => void;
}) {
  const ogSrc = `/m/${encodeURIComponent(postId)}/opengraph-image`;
  const fallback = mediaUrl?.trim() || slideUrls[0] || processThumbUrls[0] || "";
  const focalStyle = ii1FocalStyle(mediaFocal);
  const frameCss = aspect
    ? { aspectRatio: II1_ASPECT_RATIO[normalizeIi1Aspect(aspect)] }
    : undefined;

  if (mode === "playstrip") {
    const frames = slideUrls.length > 0 ? slideUrls.slice(0, 3) : fallback ? [fallback] : [];
    return (
      <div className="ii1-send-dm__preview-playstrip" aria-hidden>
        {frames.length > 0 ? (
          frames.map((url, i) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={`${url}-${i}`} src={url} alt="" />
          ))
        ) : (
          <span className="ii1-send-dm__preview-fallback">II.I</span>
        )}
        <span className="ii1-send-dm__preview-dots">
          {[0, 1, 2].map((i) => (
            <span key={i} className={i === 0 ? "is-on" : undefined} />
          ))}
        </span>
      </div>
    );
  }

  if (mode === "process") {
    const cells = processThumbUrls.length > 0 ? processThumbUrls.slice(0, 4) : fallback ? [fallback] : [];
    return (
      <div className="ii1-send-dm__preview-process" aria-hidden>
        {cells.length > 0 ? (
          cells.map((url, i) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={`${url}-${i}`} src={url} alt="" />
          ))
        ) : (
          <span className="ii1-send-dm__preview-fallback">II.I</span>
        )}
      </div>
    );
  }

  if (mode === "vault" || mode === "chronicle") {
    return (
      <div className="ii1-send-dm__preview-link" aria-hidden>
        <span className="ii1-send-dm__preview-mark">II.I</span>
        <span className="ii1-send-dm__preview-link-title">
          {projectTitle?.trim() || "Project"}
        </span>
        <span className="ii1-send-dm__preview-link-kind">
          {mode === "chronicle" ? "Chronicle line" : "Vault room"}
        </span>
      </div>
    );
  }

  /* Prefer the clicked/saved moment over OG cover (always stamp/cover 0). */
  if (fallback) {
    return (
      <div className="ii1-send-dm__preview-moment" style={frameCss} aria-hidden>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={fallback} alt="" style={focalStyle} />
      </div>
    );
  }

  return (
    <>
      {!previewFailed ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={ogSrc}
          alt=""
          width={240}
          height={300}
          loading="eager"
          decoding="async"
          onError={onPreviewError}
        />
      ) : (
        <span className="ii1-send-dm__preview-fallback">II.I</span>
      )}
    </>
  );
}

/**
 * Stable II.I share sheet: mode preview + people Send + bottom actions.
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
  mediaFocal,
  aspect,
  projectId,
  projectTitle,
  slideUrls,
  slideFrames,
  processThumbUrls,
  processFrames,
  activeSlideIndex = 0,
  activeProcessIndex = 0,
  hasProcess = false,
  stampId = null,
  stateId = null,
  parentId = null,
  vaultHandle = null,
  vaultSlug = null,
  vaultVisibility = null,
  showPreview = true,
}: Props) {
  const [peers, setPeers] = useState<Peer[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [previewFailed, setPreviewFailed] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);
  const [shareMode, setShareMode] = useState<Ii1ShareMode>("post");

  const slides = slideUrls ?? [];
  const processThumbs = processThumbUrls ?? [];
  const processExportFrames = useMemo<Ii1ShareExportFrame[]>(() => {
    if (processFrames && processFrames.length > 0) return processFrames.filter((f) => f.url?.trim());
    return processThumbs.map((url) => ({ url }));
  }, [processFrames, processThumbs]);
  const slideExportFrames = useMemo<Ii1ShareExportFrame[]>(() => {
    if (slideFrames && slideFrames.length > 0) return slideFrames.filter((f) => f.url?.trim());
    return slides.map((url) => ({ url }));
  }, [slideFrames, slides]);
  const modes = useMemo(
    () =>
      availableShareModes({
        projectId,
        slideCount: slides.length,
        hasProcess,
      }),
    [projectId, slides.length, hasProcess],
  );
  const activeMode = modes.find((m) => m.mode === shareMode) ?? modes[0];

  const canNativeShare =
    typeof navigator !== "undefined" && typeof navigator.share === "function";
  const hasMedia = Boolean(mediaUrl?.trim() || slides[0] || processThumbs[0]);

  function currentAssetUrl(mode: Ii1ShareMode): string | null {
    return pickIi1ShareAssetUrl({
      mode,
      mediaUrl,
      slideUrls: slides,
      processUrls: processExportFrames.map((f) => f.url),
      activeSlideIndex,
      activeProcessIndex,
    });
  }

  function focalForUrl(url: string | null, mode: Ii1ShareMode): Ii1MediaFocal | null | undefined {
    if (!url) return mediaFocal;
    if (mode === "playstrip") {
      return slideExportFrames.find((f) => f.url === url)?.focal ?? mediaFocal;
    }
    if (mode === "process") {
      return processExportFrames.find((f) => f.url === url)?.focal ?? mediaFocal;
    }
    return mediaFocal;
  }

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
    setShareMode("post");
    trackShareEvent("share.opened", {
      kind: "post",
      id: postId,
      has_stamp: Boolean(stampId),
      has_state: Boolean(stateId),
    });
  }, [open, postId, stampId, stateId]);

  useEffect(() => {
    if (!modes.some((m) => m.mode === shareMode)) {
      setShareMode(modes[0]?.mode ?? "post");
    }
  }, [modes, shareMode]);

  function buildPackage(mode: Ii1ShareMode = activeMode?.mode ?? "post") {
    const origin = publicWebShareOrigin(
      typeof window !== "undefined" ? window.location.origin : undefined,
    );
    const stillIndex =
      mode === "process"
        ? activeProcessIndex
        : mode === "playstrip"
          ? activeSlideIndex
          : undefined;
    const asset = currentAssetUrl(mode);
    return buildPostSharePackage({
      postId,
      handle: authorHandle,
      caption,
      mode,
      projectId,
      projectTitle,
      mediaUrl: asset || mediaUrl,
      stillIndex,
      stampId: stampId ?? undefined,
      stateId: stateId ?? undefined,
      parentId: parentId ?? undefined,
      vaultHandle,
      vaultSlug,
      vaultVisibility,
      origin,
    });
  }

  function sharePayload() {
    const mode = activeMode?.mode ?? "post";
    const pkg = buildPackage(mode);
    const textPayload = adaptTextLink(pkg);
    return { link: textPayload.url, text: textPayload.text, mode, pkg };
  }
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
      const { pkg, mode } = sharePayload();
      const card = adaptChainCard(pkg);
      trackShareEvent("share.adapter", {
        kind: pkg.kind,
        mode,
        adapter: "chainCard",
        id: pkg.id,
        view: pkg.process?.view,
        still_index: pkg.process?.stillIndex,
        has_stamp: Boolean(pkg.process?.stampId),
        has_state: Boolean(pkg.process?.stateId),
      });
      const send = await fetch(`/api/messages/${encodeURIComponent(threadId)}`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: card.body }),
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
      const { text, pkg, mode } = sharePayload();
      trackShareEvent("share.adapter", {
        kind: pkg.kind,
        mode,
        adapter: "textLink",
        id: pkg.id,
      });
      await navigator.clipboard.writeText(text);
      setStatus("Link copied with II.I tag");
      window.setTimeout(() => setStatus(null), 2200);
    } catch {
      setStatus("Could not copy link");
    } finally {
      setActionBusy(false);
    }
  }

  async function downloadMedia() {
    if (actionBusy) return;
    setActionBusy(true);
    setStatus(null);
    const mode = shareMode;
    const preferPhotos = isIi1PhoneSaveSurface();
    try {
      if (preferPhotos) {
        await downloadMediaForPhotos(mode);
        return;
      }

      /* Desktop: real image/video file download at saved crop/ratio. */
      if (mode === "process" && processExportFrames.length >= 2) {
        setStatus("Building process play…");
        const video = await exportIi1PlayVideoFile({
          frames: processExportFrames,
          aspect,
          fileName: "ii1-process.webm",
          onProgress: (label) => setStatus(label),
        });
        if (video) {
          triggerBrowserDownload(video);
          setStatus("Saved process play");
          window.setTimeout(() => setStatus(null), 1800);
          return;
        }
        setStatus("Saving process frames…");
        const n = await downloadIi1CroppedFrames(processExportFrames, aspect);
        if (n > 0) {
          setStatus(`Saved ${n} process frames`);
          window.setTimeout(() => setStatus(null), 1800);
          return;
        }
        throw new Error("Could not download");
      }

      if (mode === "playstrip" && slideExportFrames.length >= 2) {
        setStatus("Building playstrip…");
        const video = await exportIi1PlayVideoFile({
          frames: slideExportFrames,
          aspect,
          fileName: "ii1-playstrip.webm",
          onProgress: (label) => setStatus(label),
        });
        if (video) {
          triggerBrowserDownload(video);
          setStatus("Saved playstrip");
          window.setTimeout(() => setStatus(null), 1800);
          return;
        }
        setStatus("Saving playstrip…");
        const n = await downloadIi1CroppedFrames(slideExportFrames, aspect);
        if (n > 0) {
          setStatus(`Saved ${n} slides`);
          window.setTimeout(() => setStatus(null), 1800);
          return;
        }
        throw new Error("Could not download");
      }

      const asset = currentAssetUrl(mode);
      if (!asset) {
        setStatus("Nothing to save for this mode");
        return;
      }
      const file = await tryFetchShareFile(asset, {
        aspect,
        focal: focalForUrl(asset, mode),
      });
      if (!file) throw new Error("Could not download");
      triggerBrowserDownload(file);
      setStatus("Saved");
      window.setTimeout(() => setStatus(null), 1800);
    } catch {
      setStatus("Could not download");
    } finally {
      setActionBusy(false);
    }
  }

  /** Phone home / iOS-Android: share sheet → Photos, never blob Downloads dump. */
  async function downloadMediaForPhotos(mode: Ii1ShareMode) {
    const multiFrames =
      mode === "process" && processExportFrames.length >= 2
        ? processExportFrames
        : mode === "playstrip" && slideExportFrames.length >= 2
          ? slideExportFrames
          : null;

    if (multiFrames) {
      setStatus("Preparing for Photos…");

      const activeIdx =
        mode === "process"
          ? Math.max(0, Math.min(activeProcessIndex, multiFrames.length - 1))
          : Math.max(0, Math.min(activeSlideIndex, multiFrames.length - 1));

      /* Current still first (Photos-native), then neighbors for a multi-file share. */
      const ordered = [
        multiFrames[activeIdx],
        ...multiFrames.filter((_, i) => i !== activeIdx),
      ];
      const stills = await renderIi1CroppedShareFiles(ordered, aspect, 8);
      if (stills.length > 0) {
        const stillOutcome = await saveIi1MediaFilesToDevice(stills, { preferPhotos: true });
        if (stillOutcome === "shared") {
          setStatus(
            stills.length > 1
              ? "Share sheet opened. Save images to Photos."
              : "Share sheet opened. Choose Save Image.",
          );
          window.setTimeout(() => setStatus(null), 2400);
          return;
        }
        if (stillOutcome === "opened") {
          setStatus("Opened image. Long-press to Save to Photos.");
          window.setTimeout(() => setStatus(null), 2800);
          return;
        }
        if (stillOutcome === "cancelled") return;
      }

      /* Play-video when still share is unavailable (some Android WebViews). */
      setStatus("Building play for Photos…");
      const video = await exportIi1PlayVideoFile({
        frames: multiFrames,
        aspect,
        fileName: mode === "playstrip" ? "ii1-playstrip.webm" : "ii1-process.webm",
        onProgress: (label) => setStatus(label),
      });
      if (video) {
        const videoOutcome = await saveIi1MediaFilesToDevice([video], { preferPhotos: true });
        if (videoOutcome === "shared") {
          setStatus("Share sheet opened. Save to Photos.");
          window.setTimeout(() => setStatus(null), 2400);
          return;
        }
        if (videoOutcome === "cancelled") return;
      }

      throw new Error("Could not download");
    }

    const asset = currentAssetUrl(mode);
    if (!asset) {
      setStatus("Nothing to save for this mode");
      return;
    }
    setStatus("Preparing for Photos…");
    const file = await tryFetchShareFile(asset, {
      aspect,
      focal: focalForUrl(asset, mode),
    });
    if (!file) throw new Error("Could not download");
    const outcome = await saveIi1MediaFilesToDevice([file], { preferPhotos: true });
    if (outcome === "shared") {
      setStatus("Share sheet opened. Choose Save Image.");
      window.setTimeout(() => setStatus(null), 2400);
      return;
    }
    if (outcome === "opened") {
      setStatus("Opened image. Long-press to Save to Photos.");
      window.setTimeout(() => setStatus(null), 2800);
      return;
    }
    if (outcome === "cancelled") return;
    throw new Error("Could not download");
  }

  async function shareNative() {
    if (actionBusy) return;
    setActionBusy(true);
    setStatus(null);
    const { link, text, pkg, mode } = sharePayload();
    trackShareEvent("share.adapter", {
      kind: pkg.kind,
      mode,
      adapter: "ogLink",
      id: pkg.id,
    });
    try {
      const outcome = await shareLinkOnly({
        title: "II.I",
        text,
        url: link,
      });
      if (outcome === "shared_link") {
        onClose();
        return;
      }
      if (outcome === "copied") {
        setStatus("Link copied with II.I tag");
        window.setTimeout(() => setStatus(null), 2200);
        return;
      }
      if (outcome === "unavailable") {
        setStatus("Could not share. Copy the link instead.");
      }
    } catch {
      setStatus("Could not share. Copy the link instead.");
    } finally {
      setActionBusy(false);
    }
  }

  async function shareImage() {
    if (actionBusy) return;
    setActionBusy(true);
    setStatus(null);
    const { link, text, pkg, mode } = sharePayload();
    const files = adaptFilesOnly(pkg);
    trackShareEvent("share.adapter", {
      kind: pkg.kind,
      mode,
      adapter: "filesOnly",
      id: pkg.id,
    });
    const asset = files.mediaUrl || currentAssetUrl(mode);
    try {
      await navigator.clipboard.writeText(text).catch(() => undefined);
      let file: File | null = null;
      try {
        file = asset
          ? await tryFetchShareFile(asset, {
              aspect,
              focal: focalForUrl(asset, mode),
            })
          : null;
      } catch {
        file = null;
      }

      const outcome = file
        ? await shareFilesOnly([file])
        : await shareFileOrLink({ file: null, title: "II.I", text, url: link, preferLink: true });

      if (outcome === "shared") {
        setStatus("Share opened. II.I link is on your clipboard.");
        window.setTimeout(() => setStatus(null), 2400);
        return;
      }
      if (outcome === "shared_link") {
        onClose();
        return;
      }
      if (outcome === "copied") {
        setStatus("Link copied with II.I tag");
        window.setTimeout(() => setStatus(null), 2200);
        return;
      }
      if (outcome === "unavailable") {
        setStatus("Could not share media. Link is on your clipboard.");
        window.setTimeout(() => setStatus(null), 2400);
      }
    } catch {
      setStatus("Could not share media. Try Copy link.");
      window.setTimeout(() => setStatus(null), 2400);
    } finally {
      setActionBusy(false);
    }
  }

  if (!open) return null;

  return (
    <div className="ii1-send-dm" role="dialog" aria-modal="true" aria-label="Share post">
      <button type="button" className="ii1-send-dm__backdrop" aria-label="Close" onClick={onClose} />
      <div className="ii1-send-dm__panel">
        <div className="ii1-send-dm__grab" aria-hidden />

        {showPreview ? (
          <div className="ii1-send-dm__preview-wrap">
            <p className="ii1-send-dm__preview-label">
              {activeMode?.surfaceLabel ?? "Feed card"}
            </p>
            <div className="ii1-send-dm__preview" aria-hidden>
              <div className="ii1-send-dm__preview-card">
                <ShareModePreview
                  mode={activeMode?.mode ?? "post"}
                  postId={postId}
                  mediaUrl={
                    currentAssetUrl(activeMode?.mode ?? "post") || mediaUrl
                  }
                  mediaFocal={focalForUrl(
                    currentAssetUrl(activeMode?.mode ?? "post") || mediaUrl || null,
                    activeMode?.mode ?? "post",
                  )}
                  aspect={aspect}
                  slideUrls={slides}
                  processThumbUrls={processThumbs}
                  projectTitle={projectTitle}
                  previewFailed={previewFailed}
                  onPreviewError={() => setPreviewFailed(true)}
                />
              </div>
            </div>
            {activeMode?.hint ? (
              <p className="ii1-send-dm__preview-hint">{activeMode.hint}</p>
            ) : null}
          </div>
        ) : null}

        <div className="ii1-send-dm__modes" role="tablist" aria-label="Share format">
          {modes.map((m) => (
            <button
              key={m.mode}
              type="button"
              role="tab"
              aria-selected={shareMode === m.mode}
              className={`ii1-send-dm__mode${shareMode === m.mode ? " is-on" : ""}`}
              onClick={() => {
                setShareMode(m.mode);
                trackShareEvent("share.mode", {
                  kind: "post",
                  mode: m.mode,
                  id: postId,
                });
              }}
            >
              {m.label}
            </button>
          ))}
        </div>

        {!viewerSignedIn ? (
          <div className="ii1-send-dm__guest">
            <p>Sign in to send this process in II.I Line.</p>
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
              <span className="ii1-send-dm__action-label">Share asset</span>
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
