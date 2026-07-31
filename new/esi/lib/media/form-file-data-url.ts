/** Shared form-file → data URL helper for moment media uploads (create + process append). */

/** 8 MB fits compressed photos and short camera clips while data-URL storage remains in use. */
export const MAX_MOMENT_MEDIA_BYTES = 8 * 1024 * 1024;

export type FormFileDataUrl = {
  dataUrl: string;
  mediaKind: "photo" | "video";
};

/** Convert an uploaded File into an inline data URL, enforcing the moment media cap. */
export async function fileToDataUrl(file: File): Promise<FormFileDataUrl> {
  if (file.size > MAX_MOMENT_MEDIA_BYTES) {
    throw new Error(`Media must be under ${Math.round(MAX_MOMENT_MEDIA_BYTES / (1024 * 1024))} MB.`);
  }
  const buffer = Buffer.from(await file.arrayBuffer());
  const mime = file.type || "application/octet-stream";
  const dataUrl = `data:${mime};base64,${buffer.toString("base64")}`;
  const mediaKind: "photo" | "video" = mime.startsWith("video/") ? "video" : "photo";
  return { dataUrl, mediaKind };
}
