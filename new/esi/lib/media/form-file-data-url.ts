/** Shared form-file → data URL helper for moment media uploads (create + process append). */

/**
 * Keep under Vercel's ~4.5 MB function request body limit (multipart overhead included).
 * Data-URL storage also grows ~33% when base64-encoded server-side.
 */
export const MAX_MOMENT_MEDIA_BYTES = 3 * 1024 * 1024;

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
