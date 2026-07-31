/** Compress a canvas still so it fits the moment media upload cap. */

import { MAX_MOMENT_MEDIA_BYTES } from "@/lib/media/form-file-data-url";

export async function canvasToJpegFile(
  canvas: HTMLCanvasElement,
  filename = `ii1-capture-${Date.now()}.jpg`,
  maxBytes = MAX_MOMENT_MEDIA_BYTES,
): Promise<File> {
  let working = canvas;
  for (let scale = 1; scale >= 0.35; scale -= 0.15) {
    if (scale < 1) {
      const scaled = document.createElement("canvas");
      scaled.width = Math.max(1, Math.round(canvas.width * scale));
      scaled.height = Math.max(1, Math.round(canvas.height * scale));
      const ctx = scaled.getContext("2d");
      if (!ctx) throw new Error("Could not process photo");
      ctx.drawImage(canvas, 0, 0, scaled.width, scaled.height);
      working = scaled;
    }
    for (let quality = 0.92; quality >= 0.45; quality -= 0.08) {
      const blob = await new Promise<Blob | null>((resolve) =>
        working.toBlob((b) => resolve(b), "image/jpeg", quality),
      );
      if (blob && blob.size <= maxBytes) {
        return new File([blob], filename, { type: "image/jpeg" });
      }
    }
  }
  throw new Error("Photo is too large after compression. Try again closer or in lower light.");
}

/**
 * Shrink library / camera photos so Add to process can upload under the host body cap.
 * Videos are returned as-is (caller should enforce the byte limit).
 */
export async function compressMomentMediaFile(
  file: File,
  maxBytes = MAX_MOMENT_MEDIA_BYTES,
): Promise<File> {
  if (!file.type.startsWith("image/") || file.size <= maxBytes) return file;

  const bitmap = await createImageBitmap(file);
  try {
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Could not process photo");
    ctx.drawImage(bitmap, 0, 0);
    const base = file.name.replace(/\.[^.]+$/, "") || "process";
    return canvasToJpegFile(canvas, `${base}.jpg`, maxBytes);
  } finally {
    bitmap.close();
  }
}
