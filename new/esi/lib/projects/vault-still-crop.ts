/**
 * Instagram-style still crop math (cover the frame, pan + zoom, export JPEG).
 */

export type StillCropFrame = {
  /** Output width in px */
  width: number;
  /** Output height in px */
  height: number;
};

export type StillCropTransform = {
  /** Zoom relative to cover-fit (1 = image just covers the frame). */
  scale: number;
  /** Pan in frame-normalized units (−1…1-ish), 0 = centered. */
  offsetX: number;
  /** Pan in frame-normalized units (−1…1-ish), 0 = centered. */
  offsetY: number;
};

export const VAULT_STILL_FRAME: StillCropFrame = { width: 1080, height: 1440 };

/** Minimum zoom so the image always covers the crop window. */
export function coverScale(imageW: number, imageH: number, frame: StillCropFrame): number {
  if (imageW <= 0 || imageH <= 0) return 1;
  return Math.max(frame.width / imageW, frame.height / imageH);
}

/** Max pan in image pixels for a given zoom so the frame stays covered. */
export function maxPanPx(
  imageW: number,
  imageH: number,
  zoom: number,
  frame: StillCropFrame,
): { x: number; y: number } {
  const drawnW = imageW * zoom;
  const drawnH = imageH * zoom;
  return {
    x: Math.max(0, (drawnW - frame.width) / 2),
    y: Math.max(0, (drawnH - frame.height) / 2),
  };
}

export function clampTransform(
  imageW: number,
  imageH: number,
  frame: StillCropFrame,
  t: StillCropTransform,
): StillCropTransform {
  const base = coverScale(imageW, imageH, frame);
  const scale = Math.min(4, Math.max(1, t.scale));
  const zoom = base * scale;
  const max = maxPanPx(imageW, imageH, zoom, frame);
  const offsetX = Math.max(-1, Math.min(1, t.offsetX));
  const offsetY = Math.max(-1, Math.min(1, t.offsetY));
  const panX = offsetX * max.x;
  const panY = offsetY * max.y;
  const clampedX = max.x <= 0 ? 0 : Math.max(-max.x, Math.min(max.x, panX)) / (max.x || 1);
  const clampedY = max.y <= 0 ? 0 : Math.max(-max.y, Math.min(max.y, panY)) / (max.y || 1);
  return {
    scale,
    offsetX: Number.isFinite(clampedX) ? clampedX : 0,
    offsetY: Number.isFinite(clampedY) ? clampedY : 0,
  };
}

/** Source rect in natural image pixels for canvas drawImage. */
export function sourceRectForCrop(
  imageW: number,
  imageH: number,
  frame: StillCropFrame,
  t: StillCropTransform,
): { sx: number; sy: number; sw: number; sh: number } {
  const c = clampTransform(imageW, imageH, frame, t);
  const base = coverScale(imageW, imageH, frame);
  const zoom = base * c.scale;
  const max = maxPanPx(imageW, imageH, zoom, frame);
  const panX = c.offsetX * max.x;
  const panY = c.offsetY * max.y;
  // Image is centered then shifted by pan; visible frame in image space:
  const sw = frame.width / zoom;
  const sh = frame.height / zoom;
  const cx = imageW / 2 - panX / zoom;
  const cy = imageH / 2 - panY / zoom;
  const sx = Math.max(0, Math.min(imageW - sw, cx - sw / 2));
  const sy = Math.max(0, Math.min(imageH - sh, cy - sh / 2));
  return { sx, sy, sw: Math.min(sw, imageW), sh: Math.min(sh, imageH) };
}

export async function exportStillCropJpeg(
  image: HTMLImageElement,
  frame: StillCropFrame,
  t: StillCropTransform,
  quality = 0.92,
): Promise<Blob> {
  const { sx, sy, sw, sh } = sourceRectForCrop(image.naturalWidth, image.naturalHeight, frame, t);
  const canvas = document.createElement("canvas");
  canvas.width = frame.width;
  canvas.height = frame.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(image, sx, sy, sw, sh, 0, 0, frame.width, frame.height);
  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob((b) => resolve(b), "image/jpeg", quality);
  });
  if (!blob) throw new Error("Could not encode still");
  return blob;
}
