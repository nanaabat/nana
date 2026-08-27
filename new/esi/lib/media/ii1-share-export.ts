import {
  II1_FOCAL_DEFAULT,
  normalizeIi1Focal,
  type Ii1MediaFocal,
} from "@/lib/morpho/media-focal";
import { normalizeIi1Aspect, type Ii1Aspect } from "@/lib/morpho/post-formats";
import { unitFrac } from "@/lib/morpho/triptych-layout";
import { shareFilesOnly } from "@/lib/social/web-share";

export type Ii1ShareExportFrame = {
  url: string;
  focal?: Ii1MediaFocal | null;
};

const FRAME_MS = 900;
const MAX_EDGE = 1440;
/** Cap frames so heavy process shares do not OOM the tab. */
export const II1_SHARE_EXPORT_MAX_FRAMES = 24;

/** Evenly sample a frame list (first + last preserved). Used by vault reel + II.I caps. */
export function sampleExportFrames<T>(frames: T[], max = II1_SHARE_EXPORT_MAX_FRAMES): T[] {
  if (frames.length <= max) return frames;
  if (max <= 1) return frames.slice(0, 1);
  const out: T[] = [];
  for (let i = 0; i < max; i++) {
    const idx = Math.round((i * (frames.length - 1)) / (max - 1));
    out.push(frames[idx]!);
  }
  return out;
}

/** Canvas size for the post's saved aspect (longest edge capped). */
export function ii1ShareExportSize(aspect: Ii1Aspect | string | null | undefined): {
  width: number;
  height: number;
} {
  const id = normalizeIi1Aspect(aspect);
  const { w, h } = unitFrac(id);
  const scale = MAX_EDGE / Math.max(w, h);
  return {
    width: Math.max(1, Math.round(w * scale)),
    height: Math.max(1, Math.round(h * scale)),
  };
}

/** Pick the URL for a single-image share/download (current moment, not always [0]). */
export function pickIi1ShareAssetUrl(input: {
  mode: "post" | "playstrip" | "process" | string;
  mediaUrl?: string | null;
  slideUrls?: string[];
  processUrls?: string[];
  activeSlideIndex?: number;
  activeProcessIndex?: number;
}): string | null {
  const slides = input.slideUrls ?? [];
  const process = input.processUrls ?? [];
  if (input.mode === "playstrip" && slides.length > 0) {
    const i = clampIndex(input.activeSlideIndex, slides.length);
    return slides[i] || slides[0] || null;
  }
  if (input.mode === "process" && process.length > 0) {
    const i = clampIndex(input.activeProcessIndex, process.length);
    return process[i] || process[0] || null;
  }
  const main = input.mediaUrl?.trim();
  if (main) return main;
  return slides[0] || process[0] || null;
}

function clampIndex(raw: number | undefined, len: number): number {
  if (!Number.isFinite(raw) || len <= 0) return 0;
  return Math.max(0, Math.min(len - 1, Math.floor(raw as number)));
}

function loadImageElement(url: string, useCors: boolean): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (useCors) img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Failed to load image"));
    img.src = url;
  });
}

/**
 * Load an image for canvas draw/export.
 * Prefer fetch+blob (credentials) so same-origin auth media like vault viewport
 * PNGs work; Image+crossOrigin=anonymous strips cookies and fails those URLs.
 */
export async function loadImageViaFetch(url: string): Promise<HTMLImageElement> {
  const trimmed = url.trim();
  if (!trimmed) throw new Error("Failed to load image");

  if (trimmed.startsWith("data:") || trimmed.startsWith("blob:")) {
    return loadImageElement(trimmed, false);
  }

  try {
    const res = await fetch(trimmed, { credentials: "include", mode: "cors" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const blob = await res.blob();
    if (blob.size <= 0) throw new Error("Empty image");
    const objectUrl = URL.createObjectURL(blob);
    try {
      const img = await loadImageElement(objectUrl, false);
      /* Keep blob URL alive for drawImage; revoke on a delay after decode. */
      const revoke = () => URL.revokeObjectURL(objectUrl);
      if (typeof window !== "undefined") {
        window.setTimeout(revoke, 60_000);
      } else {
        setTimeout(revoke, 60_000);
      }
      return img;
    } catch (err) {
      URL.revokeObjectURL(objectUrl);
      throw err;
    }
  } catch {
    /* Public CDN / signed URL fallback (CORS-enabled hosts). */
    return loadImageElement(trimmed, true);
  }
}

/**
 * Pure cover + object-position + centered zoom rect (matches CSS object-fit/cover
 * then transform: scale(zoom) with transform-origin 50% 50%).
 */
export function ii1FocalCoverRect(
  imgW: number,
  imgH: number,
  boxW: number,
  boxH: number,
  focal?: Ii1MediaFocal | null,
): { dx: number; dy: number; dw: number; dh: number } {
  const f = normalizeIi1Focal(focal ?? II1_FOCAL_DEFAULT);
  const iw = Math.max(1, imgW);
  const ih = Math.max(1, imgH);
  const bw = Math.max(1, boxW);
  const bh = Math.max(1, boxH);
  const cover = Math.max(bw / iw, bh / ih);
  const sw = iw * cover;
  const sh = ih * cover;
  const ox = (bw - sw) * (f.x / 100);
  const oy = (bh - sh) * (f.y / 100);
  const cx = bw / 2;
  const cy = bh / 2;
  const z = f.zoom;
  return {
    dx: cx + (ox - cx) * z,
    dy: cy + (oy - cy) * z,
    dw: sw * z,
    dh: sh * z,
  };
}

/**
 * Draw object-fit:cover + object-position + zoom into a box (matches feed framing).
 */
export function drawIi1FocalCover(
  ctx: CanvasRenderingContext2D,
  img: CanvasImageSource & { width: number; height: number },
  box: { width: number; height: number },
  focal?: Ii1MediaFocal | null,
): void {
  const el = img as HTMLImageElement;
  const iw = Math.max(1, Number(el.naturalWidth || img.width) || 1);
  const ih = Math.max(1, Number(el.naturalHeight || img.height) || 1);
  const rect = ii1FocalCoverRect(iw, ih, box.width, box.height, focal);
  ctx.fillStyle = "#0a0a0b";
  ctx.fillRect(0, 0, box.width, box.height);
  ctx.drawImage(img, rect.dx, rect.dy, rect.dw, rect.dh);
}

/** One still at the post's saved crop/ratio. */
export async function renderIi1CroppedShareFile(input: {
  url: string;
  aspect?: Ii1Aspect | string | null;
  focal?: Ii1MediaFocal | null;
  fileName?: string;
}): Promise<File | null> {
  try {
    const img = await loadImageViaFetch(input.url);
    const size = ii1ShareExportSize(input.aspect);
    const canvas = document.createElement("canvas");
    canvas.width = size.width;
    canvas.height = size.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    drawIi1FocalCover(ctx, img, size, input.focal);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), "image/jpeg", 0.92),
    );
    if (!blob) return null;
    return new File([blob], input.fileName || "ii1-post.jpg", { type: "image/jpeg" });
  } catch {
    return null;
  }
}

/** Play-video of process/playstrip frames at saved aspect + crop. */
export async function exportIi1PlayVideoFile(input: {
  frames: Ii1ShareExportFrame[];
  aspect?: Ii1Aspect | string | null;
  fileName?: string;
  onProgress?: (label: string) => void;
}): Promise<File | null> {
  try {
    const frames = input.frames
      .filter((f) => f.url?.trim())
      .slice(0, II1_SHARE_EXPORT_MAX_FRAMES);
    if (frames.length < 2) return null;
    if (typeof MediaRecorder === "undefined") return null;

    const size = ii1ShareExportSize(input.aspect);
    const canvas = document.createElement("canvas");
    canvas.width = size.width;
    canvas.height = size.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    input.onProgress?.("Loading frames…");
    const images: { img: HTMLImageElement; focal?: Ii1MediaFocal | null }[] = [];
    for (const frame of frames) {
      try {
        const img = await loadImageViaFetch(frame.url);
        images.push({ img, focal: frame.focal });
      } catch {
        /* skip unloadable frame */
      }
    }
    if (images.length < 2) return null;

    const stream = canvas.captureStream(30);
    const mimeType = MediaRecorder.isTypeSupported("video/webm;codecs=vp9")
      ? "video/webm;codecs=vp9"
      : MediaRecorder.isTypeSupported("video/webm")
        ? "video/webm"
        : "";
    if (!mimeType) return null;

    const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 4_000_000 });
    const chunks: Blob[] = [];
    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunks.push(e.data);
    };

    const done = new Promise<Blob>((resolve, reject) => {
      recorder.onstop = () => resolve(new Blob(chunks, { type: mimeType }));
      recorder.onerror = () => reject(new Error("Recording failed"));
    });

    recorder.start();
    for (let i = 0; i < images.length; i++) {
      input.onProgress?.(`Rendering ${i + 1} / ${images.length}`);
      drawIi1FocalCover(ctx, images[i].img, size, images[i].focal);
      await new Promise((r) => setTimeout(r, FRAME_MS));
    }
    recorder.stop();
    const blob = await done;
    for (const track of stream.getTracks()) track.stop();
    canvas.width = 0;
    canvas.height = 0;
    const name = input.fileName || "ii1-process.webm";
    return new File([blob], name, { type: mimeType });
  } catch {
    return null;
  }
}

/** Trigger a browser download for a File/Blob. */
export function triggerBrowserDownload(file: File | Blob, fileName?: string): void {
  const url = URL.createObjectURL(file);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName || (file instanceof File ? file.name : "ii1-download");
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/**
 * Phone home / real iOS-Android: Download should route to Photos via share sheet,
 * not a browser Downloads dump (`<a download>` is ignored or goes to Files on iOS).
 */
export function isIi1PhoneSaveSurface(input?: {
  userAgent?: string;
  width?: number;
  pathname?: string;
}): boolean {
  if (typeof window === "undefined" && !input) return false;
  const ua = input?.userAgent ?? (typeof navigator !== "undefined" ? navigator.userAgent : "");
  if (/iPhone|iPad|iPod|Android/i.test(ua)) return true;
  const path =
    input?.pathname ?? (typeof window !== "undefined" ? window.location.pathname : "");
  if (path.startsWith("/explore/phone")) return true;

  if (typeof input?.width === "number") {
    return input.width > 0 && input.width <= 820;
  }

  if (typeof window === "undefined") return false;
  if (window.matchMedia("(max-width: 820px)").matches) return true;
  const w = window.innerWidth || window.screen?.width || 0;
  return w > 0 && w <= 820;
}

/** Open a blob/file so iOS can long-press Save Image when share is unavailable. */
export function openBlobInNewTab(file: Blob): void {
  const url = URL.createObjectURL(file);
  const opened = window.open(url, "_blank", "noopener,noreferrer");
  if (!opened) {
    /* Popup blocked: navigate current tab as last resort. */
    window.location.assign(url);
  }
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export type Ii1SaveMediaOutcome =
  | "shared"
  | "downloaded"
  | "opened"
  | "cancelled"
  | "unavailable";

/**
 * Desktop: real file download. Phone: files-only share (Photos) or open image for Save.
 */
export async function saveIi1MediaFilesToDevice(
  files: File[],
  opts?: { preferPhotos?: boolean },
): Promise<Ii1SaveMediaOutcome> {
  const list = files.filter((f) => f && f.size > 0);
  if (list.length === 0) return "unavailable";

  const preferPhotos = opts?.preferPhotos ?? isIi1PhoneSaveSurface();
  if (!preferPhotos) {
    for (const file of list) {
      triggerBrowserDownload(file);
      await new Promise((r) => setTimeout(r, 120));
    }
    return "downloaded";
  }

  const outcome = await shareFilesOnly(list);
  if (outcome === "shared") return "shared";
  if (outcome === "cancelled") return "cancelled";

  const still = list.find((f) => (f.type || "").startsWith("image/")) || list[0];
  if (still && (still.type || "").startsWith("image/")) {
    openBlobInNewTab(still);
    return "opened";
  }

  return "unavailable";
}

/** Fallback when play-video is unavailable: each frame as a cropped JPEG. */
export async function downloadIi1CroppedFrames(
  frames: Ii1ShareExportFrame[],
  aspect?: Ii1Aspect | string | null,
): Promise<number> {
  let saved = 0;
  const capped = frames.slice(0, II1_SHARE_EXPORT_MAX_FRAMES);
  for (let i = 0; i < capped.length; i++) {
    try {
      const file = await renderIi1CroppedShareFile({
        url: capped[i].url,
        aspect,
        focal: capped[i].focal,
        fileName: `ii1-process-${String(i + 1).padStart(2, "0")}.jpg`,
      });
      if (!file) continue;
      triggerBrowserDownload(file);
      saved += 1;
    } catch {
      /* skip frame; do not crash the tree */
    }
    await new Promise((r) => setTimeout(r, 180));
  }
  return saved;
}

/** Build cropped JPEGs for phone Photos share (cap kept small for canShare). */
export async function renderIi1CroppedShareFiles(
  frames: Ii1ShareExportFrame[],
  aspect?: Ii1Aspect | string | null,
  maxFrames: number = 8,
): Promise<File[]> {
  const out: File[] = [];
  const capped = frames.slice(0, Math.min(maxFrames, II1_SHARE_EXPORT_MAX_FRAMES));
  for (let i = 0; i < capped.length; i++) {
    try {
      const file = await renderIi1CroppedShareFile({
        url: capped[i].url,
        aspect,
        focal: capped[i].focal,
        fileName: `ii1-process-${String(i + 1).padStart(2, "0")}.jpg`,
      });
      if (file) out.push(file);
    } catch {
      /* skip */
    }
  }
  return out;
}
